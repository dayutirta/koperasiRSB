import axios from "axios";
import bcrypt from "bcryptjs";
import { and, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import fs from "fs";
import path from "path";
import { db } from "../../config/database.js";
import {
  SignatureAdminTable, TopupTable, UserTable,
} from "../../db/schema.js";
import { env } from "../../config/env.js";
import { parsePagination, buildMeta } from "../../shared/response.js";
import { createDefaultWalletsLokal } from "../wallet/wallet.service.js";
import { sendTextWA } from "../notification/baileys/baileys.service.js";
import { invalidate } from "../../shared/cache.js";
import type { UpdateProfileInput, UpdateUserStatusInput, UpdateUserRoleInput, ChangePasswordInput } from "./user.validation.js";

// Axios instance ke wallet service
const walletApi = axios.create({
  baseURL: env.WALLET_URL,
  headers: { "Content-Type": "application/json", "x-api-key": env.API_KEY },
  timeout: 10_000,
});

// Kolom aman — tidak expose password
const SAFE_COLS = {
  id: UserTable.id,
  nama: UserTable.nama,
  no_hp: UserTable.no_hp,
  role: UserTable.role,
  status: UserTable.status,
  tempat_lahir: UserTable.tempat_lahir,
  tanggal_lahir: UserTable.tanggal_lahir,
  provinsi: UserTable.provinsi,
  kota: UserTable.kota,
  kecamatan: UserTable.kecamatan,
  alamat: UserTable.alamat,
  nik: UserTable.nik,
  foto_profile: UserTable.foto_profile,
  foto_diri: UserTable.foto_diri,
  foto_ktp: UserTable.foto_ktp,
  created_at: UserTable.created_at,
  updated_at: UserTable.updated_at,
};

// ── Read ──────────────────────────────────────────────────────────────────────

export async function getAllUsers(query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);
  const search = query.search ? String(query.search) : null;
  const status = query.status ? String(query.status) : null;

  const rows = await db
    .select(SAFE_COLS)
    .from(UserTable)
    .where(
      and(
        isNull(UserTable.deleted_at),
        search ? ilike(UserTable.nama, `%${search}%`) : undefined,
        status ? eq(UserTable.status, status as any) : undefined
      )
    )
    .limit(limit)
    .offset(offset)
    .orderBy(desc(UserTable.created_at));

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(UserTable)
    .where(isNull(UserTable.deleted_at));

  return { data: rows, meta: buildMeta(page, limit, Number(total)) };
}

export async function countUsers() {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)` })
    .from(UserTable)
    .where(isNull(UserTable.deleted_at));
  return Number(total);
}

export async function getUserById(id: string) {
  const [user] = await db
    .select(SAFE_COLS)
    .from(UserTable)
    .where(and(eq(UserTable.id, id), isNull(UserTable.deleted_at)))
    .limit(1);

  if (!user) throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 });

  // Jika admin → sertakan signature terbaru
  if (user.role === "ADMIN") {
    const [sig] = await db
      .select({ signature: SignatureAdminTable.signature })
      .from(SignatureAdminTable)
      .where(eq(SignatureAdminTable.id_user, id))
      .orderBy(desc(SignatureAdminTable.created_at))
      .limit(1);

    return { ...user, signature: sig?.signature ?? null };
  }

  return user;
}

// ── Update ─────────────────────────────────────────────────────────────────────

export async function updateProfile(id: string, input: UpdateProfileInput, files?: {
  foto_profile?: string;
  foto_diri?: string;
  foto_ktp?: string;
  signature?: string;
}) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ role: UserTable.role })
      .from(UserTable)
      .where(and(eq(UserTable.id, id), isNull(UserTable.deleted_at)))
      .limit(1);

    if (!existing) throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 });

    await tx.update(UserTable)
      .set({
        ...input,
        ...(files?.foto_profile ? { foto_profile: files.foto_profile } : {}),
        ...(files?.foto_diri ? { foto_diri: files.foto_diri } : {}),
        ...(files?.foto_ktp ? { foto_ktp: files.foto_ktp } : {}),
        updated_at: new Date(),
      })
      .where(eq(UserTable.id, id));

    // Jika admin dan ada signature baru — simpan ke SignatureAdminTable
    if (existing.role === "ADMIN" && files?.signature) {
      await tx.insert(SignatureAdminTable).values({
        id_user: id,
        signature: files.signature,
      });
    }

    return getUserById(id);
  });
}

export async function updateStatus(id: string, input: UpdateUserStatusInput) {
  return db.transaction(async (tx) => {
    await tx.update(UserTable)
      .set({ status: input.status, updated_at: new Date() })
      .where(eq(UserTable.id, id));

    // Simpanan tidak perlu dibuat otomatis — user bayar sendiri via topup
    // createDefaultWalletsLokal dipanggil untuk future-proof jika ada perubahan
    if (input.status === "AKTIF") {
      await createDefaultWalletsLokal(id);
    }

    await invalidate("dashboard:stats");
  });
}

export async function updateRole(id: string, input: UpdateUserRoleInput) {
  await db.update(UserTable)
    .set({ role: input.role, updated_at: new Date() })
    .where(eq(UserTable.id, id));
  await invalidate("dashboard:stats");
}

export async function changePassword(id: string, input: ChangePasswordInput) {
  const [user] = await db
    .select({ password: UserTable.password })
    .from(UserTable)
    .where(eq(UserTable.id, id))
    .limit(1);

  if (!user) throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 });

  const valid = await bcrypt.compare(input.current_password, user.password);
  if (!valid) throw Object.assign(new Error("Password lama salah"), { statusCode: 400 });

  await db.update(UserTable)
    .set({ password: await bcrypt.hash(input.new_password, 12), updated_at: new Date() })
    .where(eq(UserTable.id, id));
}

// ── Reject user + notif WA ────────────────────────────────────────────────────

export async function rejectUser(id: string, message: string) {
  const [user] = await db
    .select({ no_hp: UserTable.no_hp })
    .from(UserTable)
    .where(eq(UserTable.id, id))
    .limit(1);

  if (!user) throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 });

  await db.update(UserTable)
    .set({ status: "DITOLAK", updated_at: new Date() })
    .where(eq(UserTable.id, id));

  // Kirim notif WA
  if (user.no_hp) {
    try {
      await sendTextWA(user.no_hp, `Maaf, akun Anda ditolak oleh admin karena ${message}`);
    } catch (e) {
      console.error("[User] Gagal kirim notif WA reject:", e);
    }
  }

  await invalidate("dashboard:stats");
}

// ── Upgrade ke Platinum via Wallet Service ────────────────────────────────────

/**
 * User mengajukan upgrade ke PLATINUM:
 *   1. Cek/buat wallet saldo di wallet service
 *   2. Buat topup UPGRADE USER via wallet service (nominal Rp 1.000.000 + setor opsional)
 * Role BELUM diubah — menunggu konfirmasi admin via accUpgrade.
 */
export async function upgradeUserToPlatinum(
  id: string,
  topupData: { nama_bank: string; no_rekening: string; nama_pemilik_rekening: string },
  nominal: number = 0,
  buktiBayarPath: string
) {
  const [user] = await db
    .select({ nama: UserTable.nama, no_hp: UserTable.no_hp })
    .from(UserTable)
    .where(eq(UserTable.id, id))
    .limit(1);

  if (!user) throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 });

  // Cek/buat wallet saldo di wallet service
  let walletId: string;
  try {
    const res = await walletApi.get(`/wallet/user/${id}`);
    walletId = res.data.data.id;
  } catch (err: any) {
    if (err.response?.data?.message?.includes("not found")) {
      const res = await walletApi.post("/wallet/create", { id_user: id });
      walletId = res.data.data.id;
    } else {
      const msg = err.response?.data?.message ?? err.message;
      throw Object.assign(new Error(msg), { statusCode: 502 });
    }
  }

  const BIAYA_UPGRADE = 1_000_000;
  const nominalTotal = BIAYA_UPGRADE + nominal;

  // Build multipart form — sama dengan kode lama
  const boundary = "--------------------------" + Date.now().toString(16);
  const parts: Buffer[] = [];

  const fields: Record<string, string> = {
    id_wallet: walletId,
    nama: user.nama,
    nama_bank: topupData.nama_bank,
    no_rekening: topupData.no_rekening,
    nama_pemilik_rekening: topupData.nama_pemilik_rekening,
    nominal: nominalTotal.toString(),
    jenis: "UPGRADE USER",
    status: "MENUNGGU KONFIRMASI",
  };

  for (const [key, value] of Object.entries(fields)) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
    ));
  }

  if (fs.existsSync(buktiBayarPath)) {
    const fileContent = fs.readFileSync(buktiBayarPath);
    const fileName = path.basename(buktiBayarPath);
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="bukti_pembayaran"; filename="${fileName}"\r\nContent-Type: image/png\r\n\r\n`
      ),
      fileContent,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    );
  } else {
    parts.push(Buffer.from(`--${boundary}--\r\n`));
  }

  const formData = Buffer.concat(parts as unknown as Uint8Array[]);

  await walletApi.post("/topup/create", formData, {
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "Content-Length": formData.length,
    },
  });

  return { message: "Pengajuan upgrade dikirim, menunggu konfirmasi admin" };
}

/**
 * Admin konfirmasi upgrade:
 *   1. Acc topup di wallet service
 *   2. Update role user ke PLATINUM di DB
 */
export async function accUpgradeUserToPlatinum(topupId: string) {
  // Ambil detail topup dari wallet service
  const topupRes = await walletApi.get(`/topup/${topupId}`);
  const topupInfo = topupRes.data?.data;
  if (!topupInfo) throw Object.assign(new Error("Topup tidak ditemukan"), { statusCode: 404 });

  // Ambil wallet untuk dapat id_user
  const walletRes = await walletApi.get(`/wallet/${topupInfo.id_wallet}`);
  const walletInfo = walletRes.data?.data;
  if (!walletInfo) throw Object.assign(new Error("Wallet tidak ditemukan"), { statusCode: 404 });

  // Acc topup di wallet service
  await walletApi.put(`/topup/acc/${topupId}`);

  // Update role user ke PLATINUM
  await db.update(UserTable)
    .set({ role: "PLATINUM", updated_at: new Date() })
    .where(eq(UserTable.id, walletInfo.id_user));

  await invalidate("dashboard:stats");
  return { message: "Upgrade ke PLATINUM berhasil dikonfirmasi" };
}

// ── Delete (soft) ─────────────────────────────────────────────────────────────

export async function softDeleteUser(id: string) {
  await db.update(UserTable)
    .set({ deleted_at: new Date() })
    .where(eq(UserTable.id, id));
  await invalidate("dashboard:stats");
}