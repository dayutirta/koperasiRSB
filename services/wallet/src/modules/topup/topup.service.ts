import { eq, and, desc, ilike, gte, lte, count, or } from "drizzle-orm";
import { db } from "../../config/database.js";
import { redis, isRedisAvailable } from "../../config/redis.js";
import { TopupTable, WalletTable, type NewTopup } from "../../db/schema.js";
import { walletService } from "../wallet/wallet.service.js";
import {
  briTransferIntrabank,
  briTransferInterbank,
} from "../../shared/bri-client.js";
import { env } from "../../config/env.js";
import type {
  CreateTopupDto,
  WithdrawDto,
  DebitDto,
  RefundDto,
  TopupListQuery,
} from "./topup.validation.js";

const UPGRADE_PLATINUM_AMOUNT = 1_000_000;
const IDEMPOTENCY_TTL = 86_400; // 24 jam (detik)

export class TopupService {
  // ── Idempotency ─────────────────────────────────────────────────────────────
  /**
   * Cek idempotency_key:
   *   1. Coba Redis dulu (cepat)
   *   2. Fallback ke DB — query kolom idempotency_key di ws_topup
   * Return: topupId jika sudah ada, null jika belum
   */
  private async checkIdempotency(key: string): Promise<string | null> {
    // Coba Redis
    if (isRedisAvailable()) {
      try {
        const val = await redis.get(`idempotency:${key}`);
        if (val) return val;
      } catch {
        // Redis error → lanjut ke DB fallback
      }
    }

    // DB fallback — idempotency_key sudah ada index unique di schema
    const existing = await db.query.TopupTable.findFirst({
      where: eq(TopupTable.idempotency_key, key),
      columns: { id: true },
    });

    return existing?.id ?? null;
  }

  private async setIdempotency(key: string, topupId: string) {
    // Simpan ke Redis jika tersedia
    if (isRedisAvailable()) {
      try {
        await redis.set(`idempotency:${key}`, topupId, "EX", IDEMPOTENCY_TTL);
      } catch {
        // Redis down — tidak apa-apa, DB sudah menyimpan key via kolom unik
      }
    }
    // Kolom idempotency_key di DB sudah di-insert bersamaan dengan record
    // sehingga DB selalu jadi source of truth
  }

  // ── Serialize ────────────────────────────────────────────────────────────────
  static serialize(row: typeof TopupTable.$inferSelect) {
    return {
      ...row,
      nominal: Number(row.nominal),
      saldo_sebelum: Number(row.saldo_sebelum),
      saldo_sesudah: Number(row.saldo_sesudah),
    };
  }

  // ── CREATE TOPUP SALDO / UPGRADE USER ───────────────────────────────────────
  async createTopup(dto: CreateTopupDto, buktiBayarPath?: string) {
    if (dto.idempotency_key) {
      const existingId = await this.checkIdempotency(dto.idempotency_key);
      if (existingId) {
        const row = await this.getById(existingId);
        return row;
      }
    }

    if (dto.jenis === "UPGRADE USER" && dto.nominal !== UPGRADE_PLATINUM_AMOUNT) {
      throw new Error(
        `Nominal upgrade PLATINUM harus Rp ${UPGRADE_PLATINUM_AMOUNT.toLocaleString("id-ID")}`
      );
    }

    const wallet = await walletService.getById(dto.id_wallet);
    if (!wallet) throw new Error("Wallet tidak ditemukan");
    if (wallet.id_user !== dto.id_user) throw new Error("Wallet bukan milik user ini");

    const data: NewTopup = {
      id_wallet: dto.id_wallet,
      id_user: dto.id_user,
      nama: dto.nama,
      jenis: dto.jenis ?? "TOPUP SALDO",
      nominal: BigInt(dto.nominal),
      saldo_sebelum: wallet.saldo,
      saldo_sesudah: wallet.saldo,
      status: "MENUNGGU KONFIRMASI",
      keterangan: dto.keterangan ?? null,
      bukti_pembayaran: buktiBayarPath ?? null,
      idempotency_key: dto.idempotency_key ?? null,
    };

    const [topup] = await db.insert(TopupTable).values(data).returning();

    if (dto.idempotency_key) {
      await this.setIdempotency(dto.idempotency_key, topup.id);
    }

    return TopupService.serialize(topup);
  }

  // ── KONFIRMASI TOPUP (admin) ────────────────────────────────────────────────
  async confirmTopup(topupId: string, keterangan?: string) {
    const topup = await db.query.TopupTable.findFirst({
      where: eq(TopupTable.id, topupId),
    });

    if (!topup) throw new Error("Data topup tidak ditemukan");
    if (topup.status !== "MENUNGGU KONFIRMASI") {
      throw new Error(`Topup sudah dalam status ${topup.status}`);
    }
    if (topup.jenis !== "TOPUP SALDO" && topup.jenis !== "UPGRADE USER") {
      throw new Error("Endpoint ini hanya untuk TOPUP SALDO / UPGRADE USER");
    }

    const updatedWallet = await walletService.credit(topup.id_wallet, topup.nominal);

    const [updated] = await db
      .update(TopupTable)
      .set({
        status: "SUKSES",
        saldo_sesudah: updatedWallet.saldo,
        keterangan: keterangan ?? topup.keterangan,
        confirmed_at: new Date(),
        updated_at: new Date(),
      })
      .where(eq(TopupTable.id, topupId))
      .returning();

    return TopupService.serialize(updated);
  }

  // ── WITHDRAW (request penarikan) ────────────────────────────────────────────
  async createWithdraw(dto: WithdrawDto) {
    if (dto.idempotency_key) {
      const existingId = await this.checkIdempotency(dto.idempotency_key);
      if (existingId) {
        return await this.getById(existingId);
      }
    }

    const wallet = await walletService.getById(dto.id_wallet);
    if (!wallet) throw new Error("Wallet tidak ditemukan");
    if (wallet.id_user !== dto.id_user) throw new Error("Wallet bukan milik user ini");
    if (wallet.status !== "AKTIF") throw new Error("Wallet tidak aktif");
    if (wallet.saldo < BigInt(dto.nominal)) throw new Error("Saldo tidak mencukupi");

    // Lock saldo saat request — bukan saat confirm
    const updatedWallet = await walletService.debit(dto.id_wallet, BigInt(dto.nominal));

    const data: NewTopup = {
      id_wallet: dto.id_wallet,
      id_user: dto.id_user,
      nama: dto.nama,
      jenis: "WITHDRAW",
      nominal: BigInt(dto.nominal),
      saldo_sebelum: wallet.saldo,
      saldo_sesudah: updatedWallet.saldo,
      status: "MENUNGGU KONFIRMASI",
      keterangan: dto.keterangan ?? null,
      nama_bank: dto.nama_bank,
      no_rekening: dto.no_rekening,
      nama_pemilik_rekening: dto.nama_pemilik_rekening,
      bank_code: dto.bank_code ?? null,
      idempotency_key: dto.idempotency_key ?? null,
    };

    const [topup] = await db.insert(TopupTable).values(data).returning();

    if (dto.idempotency_key) {
      await this.setIdempotency(dto.idempotency_key, topup.id);
    }

    return TopupService.serialize(topup);
  }

  // ── KONFIRMASI WITHDRAW (admin) + transfer BRI ──────────────────────────────
  async confirmWithdraw(topupId: string, buktiBayarPath?: string, keterangan?: string) {
    const topup = await db.query.TopupTable.findFirst({
      where: eq(TopupTable.id, topupId),
    });

    if (!topup) throw new Error("Data penarikan tidak ditemukan");
    if (topup.jenis !== "WITHDRAW") throw new Error("Bukan transaksi WITHDRAW");
    if (topup.status !== "MENUNGGU KONFIRMASI") {
      throw new Error(`Penarikan sudah dalam status ${topup.status}`);
    }

    await db
      .update(TopupTable)
      .set({ status: "DIPROSES", updated_at: new Date() })
      .where(eq(TopupTable.id, topupId));

    let briRef = "";
    let briPartnerRef = "";
    let transferError: string | undefined;

    try {
      const partnerRef = `WD-${topupId.replace(/-/g, "").slice(0, 20)}`;
      const isBriToSameBri = !topup.bank_code || topup.bank_code === "002";

      const briResult = isBriToSameBri
        ? await briTransferIntrabank({
            sourceAccountNo: env.bri.sourceAccount,
            beneficiaryAccountNo: topup.no_rekening!,
            amount: Number(topup.nominal),
            remark: `Penarikan Koperasi RSB - ${topup.nama}`,
            partnerReferenceNo: partnerRef,
            customerReference: `WD${Date.now().toString().slice(-8)}`,
          })
        : await briTransferInterbank({
            sourceAccountNo: env.bri.sourceAccount,
            beneficiaryBankCode: topup.bank_code!,
            beneficiaryAccountNo: topup.no_rekening!,
            beneficiaryAccountName: topup.nama_pemilik_rekening ?? "",
            amount: Number(topup.nominal),
            remark: `Penarikan Koperasi RSB - ${topup.nama}`,
            partnerReferenceNo: partnerRef,
            customerReference: `WD${Date.now().toString().slice(-8)}`,
          });

      briRef = briResult?.referenceNo ?? "";
      briPartnerRef = partnerRef;
    } catch (err) {
      transferError = err instanceof Error ? err.message : String(err);
      console.error("[BRI] Transfer withdraw gagal:", transferError);

      if (!env.isSandbox) {
        // Production: rollback saldo, mark GAGAL
        await walletService.credit(topup.id_wallet, topup.nominal);
        await db
          .update(TopupTable)
          .set({
            status: "GAGAL",
            keterangan: `Transfer BRI gagal: ${transferError}`,
            updated_at: new Date(),
          })
          .where(eq(TopupTable.id, topupId));
        throw new Error(`Transfer BRI gagal: ${transferError}`);
      }
    }

    const [updated] = await db
      .update(TopupTable)
      .set({
        status: "SUKSES",
        bri_reference_no: briRef || null,
        bri_partner_ref: briPartnerRef || null,
        bukti_transfer: buktiBayarPath ?? null,
        keterangan:
          keterangan ?? (transferError ? `[SANDBOX DUMMY] ${transferError}` : null),
        confirmed_at: new Date(),
        updated_at: new Date(),
      })
      .where(eq(TopupTable.id, topupId))
      .returning();

    return TopupService.serialize(updated);
  }

  // ── DEBIT (saat beli token) ─────────────────────────────────────────────────
  async debit(dto: DebitDto) {
    if (dto.idempotency_key) {
      const existingId = await this.checkIdempotency(dto.idempotency_key);
      if (existingId) return await this.getById(existingId);
    }

    const wallet = await walletService.getById(dto.id_wallet);
    if (!wallet) throw new Error("Wallet tidak ditemukan");
    if (wallet.id_user !== dto.id_user) throw new Error("Wallet bukan milik user ini");

    const updatedWallet = await walletService.debit(dto.id_wallet, BigInt(dto.nominal));

    const data: NewTopup = {
      id_wallet: dto.id_wallet,
      id_user: dto.id_user,
      nama: dto.nama,
      jenis: "DEBIT",
      nominal: BigInt(dto.nominal),
      saldo_sebelum: wallet.saldo,
      saldo_sesudah: updatedWallet.saldo,
      status: "SUKSES",
      keterangan: dto.keterangan ?? "Pembelian token",
      idempotency_key: dto.idempotency_key ?? null,
      confirmed_at: new Date(),
    };

    const [topup] = await db.insert(TopupTable).values(data).returning();

    if (dto.idempotency_key) {
      await this.setIdempotency(dto.idempotency_key, topup.id);
    }

    return TopupService.serialize(topup);
  }

  // ── REFUND (compensating transaction) ──────────────────────────────────────
  async refund(dto: RefundDto) {
    if (dto.idempotency_key) {
      const existingId = await this.checkIdempotency(dto.idempotency_key);
      if (existingId) return await this.getById(existingId);
    }

    const wallet = await walletService.getById(dto.id_wallet);
    if (!wallet) throw new Error("Wallet tidak ditemukan");
    if (wallet.id_user !== dto.id_user) throw new Error("Wallet bukan milik user ini");

    const updatedWallet = await walletService.credit(dto.id_wallet, BigInt(dto.nominal));

    const data: NewTopup = {
      id_wallet: dto.id_wallet,
      id_user: dto.id_user,
      nama: dto.nama,
      jenis: "REFUND",
      nominal: BigInt(dto.nominal),
      saldo_sebelum: wallet.saldo,
      saldo_sesudah: updatedWallet.saldo,
      status: "SUKSES",
      keterangan: dto.keterangan ?? "Refund transaksi",
      idempotency_key: dto.idempotency_key ?? null,
      confirmed_at: new Date(),
    };

    const [topup] = await db.insert(TopupTable).values(data).returning();

    if (dto.idempotency_key) {
      await this.setIdempotency(dto.idempotency_key, topup.id);
    }

    return TopupService.serialize(topup);
  }

  // ── GET BY ID ───────────────────────────────────────────────────────────────
  async getById(id: string) {
    const row = await db.query.TopupTable.findFirst({
      where: eq(TopupTable.id, id),
    });
    if (!row) return null;
    return TopupService.serialize(row);
  }

  // ── LIST (admin) ─────────────────────────────────────────────────────────────
  async list(query: TopupListQuery) {
    const { page, limit, search, status, jenis, from, to } = query;
    const offset = (page - 1) * limit;

    const conditions: ReturnType<typeof eq>[] = [];

    if (status) conditions.push(eq(TopupTable.status, status));
    if (jenis) conditions.push(eq(TopupTable.jenis, jenis));
    if (from) conditions.push(gte(TopupTable.created_at, new Date(from)));
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      conditions.push(lte(TopupTable.created_at, toDate));
    }
    if (search) {
      conditions.push(
        or(
          ilike(TopupTable.nama, `%${search}%`),
          ilike(TopupTable.no_rekening, `%${search}%`),
          ilike(TopupTable.id_user, `%${search}%`)
        ) as ReturnType<typeof eq>
      );
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(TopupTable)
        .where(where)
        .orderBy(desc(TopupTable.created_at))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(TopupTable).where(where),
    ]);

    return {
      data: rows.map(TopupService.serialize),
      meta: {
        page,
        limit,
        total: Number(total),
        total_pages: Math.ceil(Number(total) / limit),
      },
    };
  }

  // ── LIST by userId ───────────────────────────────────────────────────────────
  async listByUserId(userId: string, query: TopupListQuery) {
    const { page, limit, status, jenis } = query;
    const offset = (page - 1) * limit;

    const conditions = [eq(TopupTable.id_user, userId)] as ReturnType<typeof eq>[];
    if (status) conditions.push(eq(TopupTable.status, status));
    if (jenis) conditions.push(eq(TopupTable.jenis, jenis));

    const where = and(...conditions);

    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(TopupTable)
        .where(where)
        .orderBy(desc(TopupTable.created_at))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(TopupTable).where(where),
    ]);

    return {
      data: rows.map(TopupService.serialize),
      meta: {
        page,
        limit,
        total: Number(total),
        total_pages: Math.ceil(Number(total) / limit),
      },
    };
  }

  // ── LIST WITHDRAW PENDING ────────────────────────────────────────────────────
  async listWithdrawPending(query: TopupListQuery) {
    const { page, limit } = query;
    const offset = (page - 1) * limit;

    const where = and(
      eq(TopupTable.jenis, "WITHDRAW"),
      eq(TopupTable.status, "MENUNGGU KONFIRMASI")
    );

    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(TopupTable)
        .where(where)
        .orderBy(desc(TopupTable.created_at))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(TopupTable).where(where),
    ]);

    return {
      data: rows.map(TopupService.serialize),
      meta: {
        page,
        limit,
        total: Number(total),
        total_pages: Math.ceil(Number(total) / limit),
      },
    };
  }
}

export const topupService = new TopupService();
