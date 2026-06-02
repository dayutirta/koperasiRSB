import axios from "axios";
import { db } from "../../config/database.js";
import { TopupTable, UserTable } from "../../db/schema.js";
import { and, desc, eq, or, sum } from "drizzle-orm";
import { env } from "../../config/env.js";
import { parsePagination, buildMeta } from "../../shared/response.js";
import { randomUUID } from "crypto";
import path from "path";
import fs from "fs";
import { z } from "zod";

// ── Axios instance ke Wallet Service ─────────────────────────────────────────

const walletApi = axios.create({
  baseURL: env.WALLET_URL,
  headers: { "Content-Type": "application/json", "x-api-key": env.API_KEY },
  timeout: 10_000,
});

function normalizeWalletError(error: any): never {
  const msg = error.response?.data?.message ?? error.message ?? "Wallet service error";
  const statusCode = error.response?.status ?? 502;
  throw Object.assign(new Error(msg), { statusCode });
}

// ── Validation schemas ────────────────────────────────────────────────────────

const NominalSchema = z.number({ coerce: true }).int()
  .min(10_000, "Minimal Rp 10.000")
  .max(500_000_000, "Maksimal Rp 500.000.000");

export const TopupSaldoSchema = z.object({
  nominal: NominalSchema,
  nama_bank: z.string().min(2).max(100),
  no_rekening: z.string().min(5).max(30),
  nama_pemilik_rekening: z.string().min(2).max(255),
});

export const WithdrawSchema = z.object({
  nominal: NominalSchema,
  nama_bank: z.string().min(2).max(100),
  no_rekening: z.string().min(5).max(30),
  nama_pemilik_rekening: z.string().min(2).max(255),
});

export const AccTopupSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["SUKSES", "GAGAL"]),
});

export const PayBagianSchema = z.object({
  id: z.string().uuid(),
});

export type TopupSaldoInput = z.infer<typeof TopupSaldoSchema>;
export type WithdrawInput = z.infer<typeof WithdrawSchema>;

// ── Helper multipart form ─────────────────────────────────────────────────────

function buildMultipartForm(fields: Record<string, any>, filePath?: string) {
  const boundary = "--------------------------" + Date.now().toString(16);
  const parts: Buffer[] = [];

  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
    ));
  }

  if (filePath && fs.existsSync(filePath)) {
    const fileContent = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mimeType = ext === ".pdf" ? "application/pdf" : "image/png";
    parts.push(
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="bukti_pembayaran"; filename="${fileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`),
      fileContent,
      Buffer.from(`\r\n--${boundary}--\r\n`)
    );
  } else {
    parts.push(Buffer.from(`--${boundary}--\r\n`));
  }

  return {
    data: Buffer.concat(parts as unknown as Uint8Array[]),
    headers: { "Content-Type": `multipart/form-data; boundary=${boundary}` },
  };
}

// ── TOPUP SALDO — via Wallet Service ─────────────────────────────────────────

export async function createTopupSaldo(userId: string, input: TopupSaldoInput, buktiBayarPath: string) {
  try {
    const [user] = await db.select({ nama: UserTable.nama }).from(UserTable).where(eq(UserTable.id, userId)).limit(1);
    const walletSaldo = await walletApi.get(`/wallet/user/${userId}`);
    const walletId = walletSaldo.data?.data?.id;

    const { data: formData, headers } = buildMultipartForm({
      id_user: userId,
      id_wallet: walletId,
      nama: user.nama,
      nominal: input.nominal,
      jenis: "TOPUP SALDO",
      nama_bank: input.nama_bank,
      no_rekening: input.no_rekening,
      nama_pemilik_rekening: input.nama_pemilik_rekening,
    }, buktiBayarPath);

    const response = await walletApi.post("/topup/create", formData, {
      headers: { ...headers, "Content-Length": formData.length },
    });
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function accTopupSaldo(id: string) {
  try {
    const response = await walletApi.put(`/topup/acc/${id}`);
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function createWithdraw(userId: string, input: WithdrawInput) {
  try {
    const [user] = await db.select({ nama: UserTable.nama }).from(UserTable).where(eq(UserTable.id, userId)).limit(1);

    // Fetch wallet untuk dapat id_wallet — wajib dikirim ke wallet service
    const walletRes = await walletApi.get(`/wallet/user/${userId}`);
    const walletId = walletRes.data?.data?.id;
    if (!walletId) throw Object.assign(new Error("Wallet user tidak ditemukan"), { statusCode: 404 });

    const response = await walletApi.post("/topup/withdraw", {
      id_user: userId,
      id_wallet: walletId,
      nama: user.nama,
      ...input,
    });
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function accWithdrawSaldo(id: string, buktiBayarPath?: string) {
  try {
    const { data: formData, headers } = buildMultipartForm({ id }, buktiBayarPath);
    const response = await walletApi.put(`/topup/withdraw/${id}`, formData, {
      headers: { ...headers, "Content-Length": formData.length },
    });
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function getWithdrawList() {
  try {
    const response = await walletApi.get("/topup/withdraw");
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

// ── SIMPANAN WAJIB / POKOK — DB koperasi lokal ───────────────────────────────

export async function paySimpananWajib(userId: string, input: any, buktiBayarPath?: string) {
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ nama: UserTable.nama }).from(UserTable).where(eq(UserTable.id, userId)).limit(1);
    const [topup] = await tx.insert(TopupTable).values({
      id_user: userId,
      nama: user.nama,
      nominal: 120_000n,
      jenis: "SIMPANAN WAJIB",
      status: "MENUNGGU KONFIRMASI",
      bukti_pembayaran: buktiBayarPath ?? null,
      idempotency_key: randomUUID(),
      ...input,
    }).returning();
    return topup;
  });
}

export async function payMember(userId: string, input: any, buktiBayarPath?: string) {
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ nama: UserTable.nama }).from(UserTable).where(eq(UserTable.id, userId)).limit(1);
    await tx.insert(TopupTable).values([
      { id_user: userId, nama: user.nama, nominal: 50_000n, jenis: "SIMPANAN POKOK", status: "MENUNGGU KONFIRMASI", bukti_pembayaran: buktiBayarPath ?? null, idempotency_key: randomUUID(), ...input },
      { id_user: userId, nama: user.nama, nominal: 120_000n, jenis: "SIMPANAN WAJIB", status: "MENUNGGU KONFIRMASI", bukti_pembayaran: buktiBayarPath ?? null, idempotency_key: randomUUID(), ...input },
    ]);
    return { message: "Tagihan simpanan dikirim" };
  });
}

export async function accSimpanan(id: string) {
  return db.transaction(async (tx) => {
    const [topup] = await tx.select().from(TopupTable).where(eq(TopupTable.id, id)).limit(1).for("update");
    if (!topup) throw Object.assign(new Error("Simpanan tidak ditemukan"), { statusCode: 404 });
    if (topup.status !== "MENUNGGU KONFIRMASI") {
      throw Object.assign(new Error(`Sudah diproses: ${topup.status}`), { statusCode: 409 });
    }
    const [updated] = await tx.update(TopupTable).set({ status: "SUKSES", updated_at: new Date() }).where(eq(TopupTable.id, id)).returning();
    return updated;
  });
}

// ── BAGIAN PEMILIK / PELAKSANA ────────────────────────────────────────────────

export async function payBagianPemilikPelaksana(input: { id: string; buktiBayarPath?: string }) {
  return db.transaction(async (tx) => {
    const [topup] = await tx.select().from(TopupTable).where(eq(TopupTable.id, input.id)).limit(1).for("update");
    if (!topup) throw Object.assign(new Error("Data tidak ditemukan"), { statusCode: 404 });
    const [updated] = await tx.update(TopupTable).set({ status: "SUKSES", updated_at: new Date(), bukti_pembayaran: input.buktiBayarPath ?? topup.bukti_pembayaran }).where(eq(TopupTable.id, input.id)).returning();
    return updated;
  });
}

// ── QUERIES ───────────────────────────────────────────────────────────────────

export async function getAllTopupFromWalletService(search?: string) {
  try {
    const response = await walletApi.get("/topup", { params: search ? { search } : {} });
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function getTopupByUserIdFromWalletService(userId: string) {
  try {
    const response = await walletApi.get(`/topup/user/${userId}`);
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function getSimpananByUserId(userId: string, query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);
  const rows = await db.select().from(TopupTable)
    .where(and(eq(TopupTable.id_user, userId), or(eq(TopupTable.jenis, "SIMPANAN WAJIB"), eq(TopupTable.jenis, "SIMPANAN POKOK"))))
    .orderBy(desc(TopupTable.created_at)).limit(limit).offset(offset);
  return { data: rows, meta: buildMeta(page, limit, rows.length) };
}

export async function getBagianPemilikPelaksana(query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);
  const rows = await db.select().from(TopupTable)
    .where(or(eq(TopupTable.jenis, "PEMILIK"), eq(TopupTable.jenis, "PELAKSANA")))
    .orderBy(desc(TopupTable.created_at)).limit(limit).offset(offset);
  return { data: rows, meta: buildMeta(page, limit, rows.length) };
}

// KAS KOPERASI = total bagian koperasi dari semua profit yang masuk (PELAKSANA + PEMILIK)
export async function getKasKoperasi() {
  const [result] = await db
    .select({ total: sum(TopupTable.nominal) })
    .from(TopupTable)
    .where(and(
      or(eq(TopupTable.jenis, "PELAKSANA"), eq(TopupTable.jenis, "PEMILIK")),
      eq(TopupTable.status, "SUKSES")
    ));
  return result?.total ? BigInt(result.total) : 0n;
}