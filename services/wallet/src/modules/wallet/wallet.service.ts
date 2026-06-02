import { eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { WalletTable, type NewWallet } from "../../db/schema.js";
import type { CreateWalletDto, UpdateWalletDto } from "./wallet.validation.js";

export class WalletService {
  // ── GET wallet by userId ────────────────────────────────────────────────────
  async getByUserId(userId: string) {
    const [wallet] = await db
      .select()
      .from(WalletTable)
      .where(eq(WalletTable.id_user, userId))
      .limit(1);

    return wallet ?? null;
  }

  // ── GET wallet by walletId ──────────────────────────────────────────────────
  async getById(walletId: string) {
    const [wallet] = await db
      .select()
      .from(WalletTable)
      .where(eq(WalletTable.id, walletId))
      .limit(1);

    return wallet ?? null;
  }

  // ── CREATE wallet ───────────────────────────────────────────────────────────
  async create(dto: CreateWalletDto) {
    // Cek duplikat
    const existing = await this.getByUserId(dto.id_user);
    if (existing) {
      throw new Error(`Wallet untuk user ${dto.id_user} sudah ada`);
    }

    const data: NewWallet = {
      id_user: dto.id_user,
      nama: dto.nama,
      saldo: BigInt(0),
      status: "AKTIF",
      account_no: dto.account_no ?? null,
    };

    const [wallet] = await db.insert(WalletTable).values(data).returning();
    return wallet;
  }

  // ── UPDATE wallet ───────────────────────────────────────────────────────────
  async update(walletId: string, dto: UpdateWalletDto) {
    const existing = await this.getById(walletId);
    if (!existing) {
      throw new Error("Wallet tidak ditemukan");
    }

    const updates: Partial<typeof WalletTable.$inferInsert> = {
      updated_at: new Date(),
    };

    if (dto.saldo !== undefined) updates.saldo = BigInt(dto.saldo);
    if (dto.status !== undefined) updates.status = dto.status;
    if (dto.account_no !== undefined) updates.account_no = dto.account_no;
    if (dto.nama !== undefined) updates.nama = dto.nama;

    const [updated] = await db
      .update(WalletTable)
      .set(updates)
      .where(eq(WalletTable.id, walletId))
      .returning();

    return updated;
  }

  // ── CREDIT saldo (tambah) ───────────────────────────────────────────────────
  async credit(walletId: string, amount: bigint) {
    const wallet = await this.getById(walletId);
    if (!wallet) throw new Error("Wallet tidak ditemukan");

    const newSaldo = wallet.saldo + amount;

    const [updated] = await db
      .update(WalletTable)
      .set({ saldo: newSaldo, updated_at: new Date() })
      .where(eq(WalletTable.id, walletId))
      .returning();

    return updated;
  }

  // ── DEBIT saldo (kurangi) ───────────────────────────────────────────────────
  async debit(walletId: string, amount: bigint) {
    const wallet = await this.getById(walletId);
    if (!wallet) throw new Error("Wallet tidak ditemukan");
    if (wallet.status !== "AKTIF") throw new Error("Wallet tidak aktif");
    if (wallet.saldo < amount) throw new Error("Saldo tidak mencukupi");

    const newSaldo = wallet.saldo - amount;

    const [updated] = await db
      .update(WalletTable)
      .set({ saldo: newSaldo, updated_at: new Date() })
      .where(eq(WalletTable.id, walletId))
      .returning();

    return updated;
  }

  // ── Serialize BigInt ────────────────────────────────────────────────────────
  static serialize(wallet: typeof WalletTable.$inferSelect) {
    return {
      ...wallet,
      saldo: Number(wallet.saldo),
    };
  }
}

export const walletService = new WalletService();
