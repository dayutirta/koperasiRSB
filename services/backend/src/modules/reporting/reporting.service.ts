import { count, eq, isNull, sql, sum } from "drizzle-orm";
import axios from "axios";
import { db } from "../../config/database.js";
import {
  UserTable, ProjectTable, TopupTable,
  ProjectWalletTable, TokenHoldingTable,
} from "../../db/schema.js";
import { cached, CacheKey } from "../../shared/cache.js";
import { getProjectManager } from "../../config/blockchain.js";
import { env } from "../../config/env.js";

const walletApi = axios.create({
  baseURL: env.WALLET_URL,
  headers: { "Content-Type": "application/json", "x-api-key": env.API_KEY },
  timeout: 5_000,
});

export async function getDashboardStats() {
  return cached(CacheKey.dashboard, async () => {
    const [userStats] = await db.select({
      total: count(UserTable.id),
      aktif: sql<number>`count(*) filter (where ${UserTable.status} = 'AKTIF')`,
      menunggu: sql<number>`count(*) filter (where ${UserTable.status} = 'MENUNGGU KONFIRMASI')`,
      platinum: sql<number>`count(*) filter (where ${UserTable.role} = 'PLATINUM')`,
      basic: sql<number>`count(*) filter (where ${UserTable.role} = 'BASIC')`,
    }).from(UserTable).where(isNull(UserTable.deleted_at));

    const [projectStats] = await db.select({
      total: count(ProjectTable.id),
      berjalan: sql<number>`count(*) filter (where ${ProjectTable.status} = 'BERJALAN')`,
      pendanaan: sql<number>`count(*) filter (where ${ProjectTable.status} = 'PENDANAAN DIBUKA')`,
      selesai: sql<number>`count(*) filter (where ${ProjectTable.status} = 'SELESAI')`,
      proses_verifikasi: sql<number>`count(*) filter (where ${ProjectTable.status} = 'PROSES VERIFIKASI')`,
    }).from(ProjectTable).where(isNull(ProjectTable.deleted_at));

    const [fundStats] = await db.select({
      total_dana_terkumpul: sql<string>`coalesce(sum(${ProjectWalletTable.dana_terkumpul}), 0)`,
      total_saldo_project: sql<string>`coalesce(sum(${ProjectWalletTable.saldo}), 0)`,
    }).from(ProjectWalletTable);

    // Simpanan dari TopupTable (bukan WalletTable — sudah dihapus dari schema koperasi)
    const [simpananStats] = await db.select({
      total_simpanan_wajib: sql<string>`coalesce(sum(${TopupTable.nominal}) filter (where ${TopupTable.jenis} = 'SIMPANAN WAJIB' and ${TopupTable.status} = 'SUKSES'), 0)`,
      total_simpanan_pokok: sql<string>`coalesce(sum(${TopupTable.nominal}) filter (where ${TopupTable.jenis} = 'SIMPANAN POKOK' and ${TopupTable.status} = 'SUKSES'), 0)`,
    }).from(TopupTable);

    // Kas koperasi = total bagian PELAKSANA + PEMILIK yang sudah SUKSES
    const [kasStats] = await db.select({
      total_kas_koperasi: sql<string>`coalesce(sum(${TopupTable.nominal}) filter (where ${TopupTable.jenis} in ('PELAKSANA','PEMILIK') and ${TopupTable.status} = 'SUKSES'), 0)`,
    }).from(TopupTable);

    const [topupStats] = await db.select({
      pending: sql<number>`count(*) filter (where ${TopupTable.status} = 'MENUNGGU KONFIRMASI')`,
    }).from(TopupTable);

    return {
      users: userStats,
      projects: projectStats,
      funds: fundStats,
      simpanan: { ...simpananStats, ...kasStats },
      topup: topupStats,
    };
  }, 120);
}

export async function getProjectSummary(projectId: string) {
  const [wallet] = await db.select().from(ProjectWalletTable).where(eq(ProjectWalletTable.id_projek, projectId)).limit(1);
  const [project] = await db.select({
    judul: ProjectTable.judul,
    status: ProjectTable.status,
    nominal_disetujui: ProjectTable.nominal_disetujui,
    jumlah_koin: ProjectTable.jumlah_koin,
    harga_per_unit: ProjectTable.harga_per_unit,
  }).from(ProjectTable).where(eq(ProjectTable.id, projectId)).limit(1);

  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });

  const [tokenStats] = await db.select({
    total_investor: sql<number>`count(distinct ${TokenHoldingTable.id_user})`,
    total_token_terjual: sql<string>`coalesce(sum(${TokenHoldingTable.jumlah_token}), 0)`,
  }).from(TokenHoldingTable).where(eq(TokenHoldingTable.id_projek, projectId));

  const persentase_terkumpul = project.nominal_disetujui && wallet
    ? ((Number(wallet.dana_terkumpul) / Number(project.nominal_disetujui)) * 100).toFixed(2)
    : "0";

  let sisa_token = 0;
  try {
    const pm = getProjectManager();
    const tokens = await pm.getTokenByProjectId(projectId);
    sisa_token = tokens.filter((t: any) => (t.idUser ?? t[2]) === "0").length;
  } catch { /* blockchain opsional */ }

  return { project, wallet, token_stats: { ...tokenStats, sisa_token, persentase_terkumpul } };
}

export async function getUserWalletSummary(userId: string) {
  // Saldo e-wallet dari wallet service
  let wallet = null;
  try {
    const res = await walletApi.get(`/wallet/user/${userId}`);
    wallet = res.data?.data ?? null;
  } catch {
    // Non-fatal — wallet service mungkin belum ada wallet untuk user ini
  }

  // Simpanan lokal dari TopupTable (simpanan wajib + pokok)
  const simpananRows = await db.select().from(TopupTable)
    .where(eq(TopupTable.id_user, userId));

  const holdings = await db.select({
    id_projek: TokenHoldingTable.id_projek,
    jumlah_token: TokenHoldingTable.jumlah_token,
    judul: ProjectTable.judul,
    status: ProjectTable.status,
    harga_per_unit: ProjectTable.harga_per_unit,
  }).from(TokenHoldingTable)
    .innerJoin(ProjectTable, eq(TokenHoldingTable.id_projek, ProjectTable.id))
    .where(eq(TokenHoldingTable.id_user, userId));

  const total_nilai_token = holdings.reduce((acc, h) => {
    return acc + (h.harga_per_unit ? Number(h.jumlah_token! * h.harga_per_unit) : 0);
  }, 0);

  return { wallet, simpanan: simpananRows, holdings, total_nilai_token };
}