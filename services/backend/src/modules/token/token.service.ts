import axios from "axios";
import { db } from "../../config/database.js";
import {
  TokenHoldingTable, ProjectTable,
  ProjectWalletTable, HistoryProjectWalletTable, HistoryProjectTable,
} from "../../db/schema.js";
import { and, eq } from "drizzle-orm";
import { getProjectManager, getDividenDistributor } from "../../config/blockchain.js";
import { cached, invalidate, CacheKey } from "../../shared/cache.js";
import { parsePagination, buildMeta } from "../../shared/response.js";
import { env } from "../../config/env.js";
import { z } from "zod";

export const BuyTokenSchema = z.object({
  project_id: z.string().uuid(),
  jumlah_token: z.number({ coerce: true }).int().min(1),
});

export const ClaimDividenSchema = z.object({
  project_id: z.string().uuid(),
});

export type BuyTokenInput = z.infer<typeof BuyTokenSchema>;

// Wallet Service axios instance
const walletApi = axios.create({
  baseURL: env.WALLET_URL,
  headers: { "Content-Type": "application/json", "x-api-key": env.API_KEY },
  timeout: 10_000,
});

/**
 * Beli token:
 * 1. Debit saldo via Wallet Service (bank)
 * 2. Kredit ProjectWallet di DB koperasi (atomic transaction)
 * 3. Update token owner di blockchain
 */
export async function buyToken(userId: string, input: BuyTokenInput) {
  const [project] = await db.select().from(ProjectTable).where(eq(ProjectTable.id, input.project_id)).limit(1);
  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });
  if (project.status !== "PENDANAAN DIBUKA") throw Object.assign(new Error("Pendanaan belum/sudah ditutup"), { statusCode: 400 });
  if (!project.harga_per_unit) throw Object.assign(new Error("Harga per unit belum diset"), { statusCode: 400 });
  if (!project.minimal_pembelian || !project.maksimal_pembelian) throw Object.assign(new Error("Batas pembelian belum diset"), { statusCode: 400 });
  if (BigInt(input.jumlah_token) < project.minimal_pembelian) throw Object.assign(new Error(`Minimal ${project.minimal_pembelian} token`), { statusCode: 400 });
  if (BigInt(input.jumlah_token) > project.maksimal_pembelian) throw Object.assign(new Error(`Maksimal ${project.maksimal_pembelian} token`), { statusCode: 400 });

  const totalBiaya = project.harga_per_unit * BigInt(input.jumlah_token);

  // Cek ketersediaan token di blockchain
  const pm = getProjectManager();
  const allTokens = await pm.getTokenByProjectId(input.project_id);
  const availableTokens = allTokens.filter((t: any) => (t.idUser ?? t[2]) === "0");
  if (!availableTokens.length) throw Object.assign(new Error("Token habis terjual"), { statusCode: 400 });
  if (availableTokens.length < input.jumlah_token) throw Object.assign(new Error(`Sisa token: ${availableTokens.length}`), { statusCode: 400 });

  // 1. Fetch wallet user — butuh id_wallet dan nama untuk debit/refund
  const walletRes = await walletApi.get(`/wallet/user/${userId}`).catch((e: any) => {
    const msg = e.response?.data?.message ?? e.message;
    throw Object.assign(new Error(`Gagal ambil wallet: ${msg}`), { statusCode: e.response?.status ?? 502 });
  });
  const wallet = walletRes.data?.data;
  if (!wallet) throw Object.assign(new Error("Wallet user tidak ditemukan"), { statusCode: 404 });

  // 2. Debit saldo via Wallet Service (sebelum DB transaction)
  try {
    await walletApi.post("/topup/debit", {
      id_user: userId,
      id_wallet: wallet.id,
      nama: wallet.nama,
      nominal: Number(totalBiaya),
      keterangan: `Pembelian ${input.jumlah_token} token project ${project.judul}`,
      idempotency_key: `debit-token-${userId}-${input.project_id}-${Date.now()}`,
    });
  } catch (e: any) {
    const msg = e.response?.data?.message ?? e.message;
    throw Object.assign(new Error(`Gagal debit saldo: ${msg}`), { statusCode: e.response?.status ?? 502 });
  }

  let allTokensSold = false;

  // 2. DB transaction: kredit project wallet + catat holding
  try {
    await db.transaction(async (tx) => {
      const [projectWallet] = await tx.select().from(ProjectWalletTable)
        .where(eq(ProjectWalletTable.id_projek, input.project_id)).limit(1).for("update");
      if (!projectWallet) throw new Error("Project wallet tidak ditemukan");

      const newDana = projectWallet.dana_terkumpul + totalBiaya;
      const newSaldo = projectWallet.saldo + totalBiaya;

      await tx.update(ProjectWalletTable)
        .set({ dana_terkumpul: newDana, saldo: newSaldo, updated_at: new Date() })
        .where(eq(ProjectWalletTable.id, projectWallet.id));

      await tx.insert(HistoryProjectWalletTable).values({
        id_project_wallet: projectWallet.id,
        nominal: totalBiaya,
        dana_tersisa: newSaldo,
        deskripsi: `Pembelian ${input.jumlah_token} token oleh user ${userId}`,
      });

      const [existing] = await tx.select().from(TokenHoldingTable)
        .where(and(eq(TokenHoldingTable.id_user, userId), eq(TokenHoldingTable.id_projek, input.project_id))).limit(1);

      if (existing) {
        await tx.update(TokenHoldingTable)
          .set({ jumlah_token: existing.jumlah_token + BigInt(input.jumlah_token), updated_at: new Date() })
          .where(eq(TokenHoldingTable.id, existing.id));
      } else {
        await tx.insert(TokenHoldingTable).values({
          id_user: userId, id_projek: input.project_id, jumlah_token: BigInt(input.jumlah_token),
        });
      }

      allTokensSold = (availableTokens.length - input.jumlah_token) === 0;
    });
  } catch (e: any) {
    // Compensating transaction: refund saldo jika DB gagal
    try {
      await walletApi.post("/topup/refund", {
        id_user: userId,
        id_wallet: wallet.id,
        nama: wallet.nama,
        nominal: Number(totalBiaya),
        keterangan: "Refund pembelian token gagal",
        idempotency_key: `refund-token-${userId}-${input.project_id}-${Date.now()}`,
      });
    } catch (refundErr) {
      console.error("[Token] Refund gagal — perlu manual:", refundErr);
    }
    throw e;
  }

  // 3. Update token owner di blockchain (background)
  _updateTokensInBackground(pm, availableTokens.slice(0, input.jumlah_token), userId);

  if (allTokensSold) {
    await db.transaction(async (tx) => {
      await tx.update(ProjectTable).set({ status: "BERJALAN", updated_at: new Date() }).where(eq(ProjectTable.id, input.project_id));
      await tx.insert(HistoryProjectTable).values({
        id_projek: input.project_id,
        history: "Proses Penggalangan Penyertaan Modal",
        keterangan: "Pendanaan berhasil memenuhi target. Project mulai berjalan.",
        status: "SUCCESS",
      });
    });
  }

  await invalidate(CacheKey.projectFunding(input.project_id));
  return {
    message: allTokensSold ? "Token berhasil dibeli. Project mulai berjalan!" : "Token berhasil dibeli",
    total_biaya: totalBiaya.toString(),
  };
}

async function _updateTokensInBackground(pm: any, tokens: any[], userId: string) {
  for (const token of tokens) {
    try {
      const tx = await pm.updateTokenUser(token.tokenId ?? token[0], userId);
      await tx.wait();
    } catch (e: any) {
      console.error(`[Token] updateTokenUser gagal:`, e.message);
    }
  }
}

export async function getProjectFundingProgress(projectId: string) {
  return cached(CacheKey.projectFunding(projectId), async () => {
    const [wallet] = await db.select().from(ProjectWalletTable).where(eq(ProjectWalletTable.id_projek, projectId)).limit(1);
    const [project] = await db.select({ nominal_disetujui: ProjectTable.nominal_disetujui }).from(ProjectTable).where(eq(ProjectTable.id, projectId)).limit(1);
    if (!wallet || !project) return null;
    const persentase = project.nominal_disetujui
      ? ((Number(wallet.dana_terkumpul) / Number(project.nominal_disetujui)) * 100).toFixed(2) : "0";
    return { dana_terkumpul: wallet.dana_terkumpul?.toString(), saldo: wallet.saldo?.toString(), persentase };
  }, 60);
}

export async function claimDividen(userId: string, projectId: string) {
  const [holding] = await db.select().from(TokenHoldingTable)
    .where(and(eq(TokenHoldingTable.id_user, userId), eq(TokenHoldingTable.id_projek, projectId))).limit(1);
  if (!holding || holding.jumlah_token === 0n) throw Object.assign(new Error("Tidak memiliki token untuk project ini"), { statusCode: 400 });
  const dd = getDividenDistributor();
  try {
    const bcTx = await dd.claimDividen(projectId, userId);
    const receipt = await bcTx.wait();
    return { tx_hash: receipt.hash };
  } catch (e: any) {
    throw Object.assign(new Error(`Klaim dividen gagal: ${e.message}`), { statusCode: 502 });
  }
}

export async function getMyTokens(userId: string, query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);
  const rows = await db.select().from(TokenHoldingTable).where(eq(TokenHoldingTable.id_user, userId)).limit(limit).offset(offset);
  return { data: rows, meta: buildMeta(page, limit, rows.length) };
}