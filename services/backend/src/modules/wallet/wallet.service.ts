import axios from "axios";
import { db } from "../../config/database.js";
import { TopupTable, UserTable } from "../../db/schema.js";
import { and, eq, or, sum } from "drizzle-orm";
import { env } from "../../config/env.js";

// ── Axios instance ke Wallet Service (BRI SNAP BI wrapper) ───────────────────

const walletApi = axios.create({
  baseURL: env.WALLET_URL,
  headers: {
    "Content-Type": "application/json",
    "x-api-key": env.API_KEY,
  },
  timeout: 10_000,
});

function normalizeWalletError(error: any): never {
  const msg = error.response?.data?.message ?? error.message ?? "Wallet service error";
  const statusCode = error.response?.status ?? 502;
  throw Object.assign(new Error(msg), { statusCode });
}

// ── Wallet Service API calls (saldo bank) ────────────────────────────────────

export async function getWalletSaldoByUserId(userId: string) {
  try {
    const response = await walletApi.get(`/wallet/user/${userId}`);
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function updateWalletById(data: { saldo: bigint | number }, walletId: string) {
  try {
    const response = await walletApi.put(`/wallet/${walletId}`, {
      saldo: data.saldo.toString(),
    });
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

export async function getBankStatement(userId: string, startDate?: string, endDate?: string) {
  try {
    const response = await walletApi.post(`/wallet/statement`, {
      userId,
      startDate,
      endDate,
    });
    return response.data;
  } catch (error) {
    normalizeWalletError(error);
  }
}

// ── Simpanan koperasi lokal (SIMPANAN WAJIB / POKOK) — dari TopupTable ───────
// WalletTable sudah dihapus dari schema koperasi (pindah ke Wallet Service).
// Simpanan wajib/pokok dicatat di TopupTable dengan id_user langsung.

export type JenisWalletLokal = "SIMPANAN WAJIB" | "SIMPANAN POKOK";

/** Total saldo simpanan per jenis untuk satu user (sum dari topup SUKSES) */
export async function getSaldoSimpananByUserId(userId: string, jenis: JenisWalletLokal) {
  const [result] = await db
    .select({ total: sum(TopupTable.nominal) })
    .from(TopupTable)
    .where(
      and(
        eq(TopupTable.id_user, userId),
        eq(TopupTable.jenis, jenis),
        eq(TopupTable.status, "SUKSES")
      )
    );
  return result?.total ? BigInt(result.total) : 0n;
}

/** Semua simpanan user (wajib + pokok) */
export async function getAllSimpananByUserId(userId: string) {
  const rows = await db
    .select()
    .from(TopupTable)
    .where(
      and(
        eq(TopupTable.id_user, userId),
        or(
          eq(TopupTable.jenis, "SIMPANAN WAJIB"),
          eq(TopupTable.jenis, "SIMPANAN POKOK")
        )
      )
    );

  // Hitung total per jenis
  const totalWajib = rows
    .filter((r) => r.jenis === "SIMPANAN WAJIB" && r.status === "SUKSES")
    .reduce((acc, r) => acc + (r.nominal ?? 0n), 0n);

  const totalPokok = rows
    .filter((r) => r.jenis === "SIMPANAN POKOK" && r.status === "SUKSES")
    .reduce((acc, r) => acc + (r.nominal ?? 0n), 0n);

  return {
    simpanan_wajib: { total: totalWajib.toString(), riwayat: rows.filter((r) => r.jenis === "SIMPANAN WAJIB") },
    simpanan_pokok: { total: totalPokok.toString(), riwayat: rows.filter((r) => r.jenis === "SIMPANAN POKOK") },
  };
}

/**
 * createDefaultWalletsLokal — dipanggil saat admin mengaktifkan user.
 * Cek dulu apakah wallet sudah ada (idempotent).
 * Jika belum → buat wallet baru di wallet service.
 */
export async function createDefaultWalletsLokal(userId: string) {
  try {
    // Cek apakah wallet sudah ada
    const existing = await walletApi.get(`/wallet/user/${userId}`);
    if (existing.data?.data?.id) {
      // Wallet sudah ada — tidak perlu buat lagi
      return [existing.data.data];
    }
  } catch (err: any) {
    // 404 = belum ada, lanjut buat. Error lain = lempar
    const status = err.response?.status;
    if (status !== 404 && status !== 400) {
      console.error("[Wallet] Gagal cek wallet saat aktivasi user:", err.message);
      // Non-fatal — jangan block aktivasi user karena wallet service down
      return [];
    }
  }

  // Ambil nama user dari DB
  try {
    const [user] = await db
      .select({ nama: UserTable.nama })
      .from(UserTable)
      .where(eq(UserTable.id, userId))
      .limit(1);

    if (!user) return [];

    const res = await walletApi.post("/wallet/create", {
      id_user: userId,
      nama: user.nama,
    });

    console.log(`[Wallet] Wallet dibuat otomatis untuk user ${userId}`);
    return [res.data?.data];
  } catch (err: any) {
    // Non-fatal — wallet bisa dibuat manual nanti
    console.error("[Wallet] Gagal buat wallet otomatis:", err.response?.data?.message ?? err.message);
    return [];
  }
}