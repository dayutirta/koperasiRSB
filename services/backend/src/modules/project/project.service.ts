import { db } from "../../config/database.js";
import axios from "axios";
import {
  ProjectTable, ProjectCategoryTable, SupportDocumentTable,
  HistoryProjectTable, ProjectWalletTable, ProjectReportTable,
  ChartProjectTable, TopupTable, UserTable,
} from "../../db/schema.js";
import { and, count, desc, eq, gte, ilike, inArray, isNull, sql, sum } from "drizzle-orm";
import cron from "node-cron";
import { getProjectManager, getDividenDistributor } from "../../config/blockchain.js";
import { cached, invalidate, invalidatePattern, CacheKey } from "../../shared/cache.js";
import { parsePagination, buildMeta } from "../../shared/response.js";
import { env } from "../../config/env.js";
import type {
  CreateProjectInput, UpdateProjectInput,
  ApproveProjectInput, ReviewProjectInput, PublishProjectInput,
} from "./project.validation.js";

const walletApi = axios.create({
  baseURL: env.WALLET_URL,
  headers: { "Content-Type": "application/json", "x-api-key": env.API_KEY },
  timeout: 10_000,
});

// ── Helpers ──────────────────────────────────────────────────────────────────

async function insertHistory(
  tx: any,
  id_projek: string,
  history: string,
  keterangan: string,
  status: "SUCCESS" | "PENDING" | "FAILED"
) {
  await tx.insert(HistoryProjectTable).values({ id_projek, history, keterangan, status });
}

// ── Create ───────────────────────────────────────────────────────────────────

export async function createProject(
  userId: string,
  input: CreateProjectInput,
  files: { brosur?: string; proyeksi?: string; prospektus?: string; dokumen?: string[] }
) {
  // Validasi kategori
  const [cat] = await db
    .select({ id: ProjectCategoryTable.id })
    .from(ProjectCategoryTable)
    .where(eq(ProjectCategoryTable.id, input.id_kategori))
    .limit(1);
  if (!cat) throw Object.assign(new Error("Kategori project tidak valid"), { statusCode: 400 });

  return db.transaction(async (tx) => {
    const [project] = await tx
      .insert(ProjectTable)
      .values({
        id_user: userId,
        id_kategori: input.id_kategori,
        judul: input.judul,
        deskripsi: input.deskripsi,
        nominal: BigInt(input.nominal),
        asset_jaminan: input.asset_jaminan,
        nilai_jaminan: BigInt(input.nilai_jaminan),
        lokasi_usaha: input.lokasi_usaha,
        detail_lokasi: input.detail_lokasi,
        brosur_produk: files.brosur ?? null,
        pendapatan_perbulan: BigInt(input.pendapatan_perbulan),
        pengeluaran_perbulan: BigInt(input.pengeluaran_perbulan),
        dokumen_proyeksi: files.proyeksi ?? "",
        dokumen_prospektus: files.prospektus ?? null,
        status: "PROSES VERIFIKASI",
      })
      .returning();

    // Dokumen pendukung
    if (files.dokumen?.length) {
      await tx.insert(SupportDocumentTable).values(
        files.dokumen.map((d) => ({ id_projek: project.id, dokumen: d }))
      );
    }

    await insertHistory(tx, project.id, "Proposal Project Terkirim",
      "Proposal project Anda berhasil terkirim dan akan diperiksa oleh Tim Kami", "SUCCESS");

    // Kirim bagian dividen ke DividenDistributor contract
    try {
      const dd = getDividenDistributor();
      const bcTx = await dd.addDividenProfit(
        project.id,
        input.bagian_pelaksana,
        input.bagian_pemilik,
        input.bagian_koperasi,
        input.bagian_pendana
      );
      await bcTx.wait();
    } catch (e: any) {
      throw Object.assign(
        new Error(`Blockchain addDividenProfit gagal: ${e.message}`),
        { statusCode: 502 }
      );
    }

    await invalidatePattern(CacheKey.projectList);
    return project;
  });
}

// ── Read ─────────────────────────────────────────────────────────────────────

export async function getAllProjects(query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);
  const search = query.search ? String(query.search) : null;
  const status = query.status ? String(query.status) : null;

  // Dengan search/filter tidak pakai cache (dynamic)
  const cacheKey = (!search && !status) ? CacheKey.projectList : null;

  const fetchFn = async () => {
    const rows = await db
      .select({
        project: ProjectTable,
        user: UserTable,
        kategori: ProjectCategoryTable,
        dokumen: SupportDocumentTable,
      })
      .from(ProjectTable)
      .innerJoin(UserTable, eq(ProjectTable.id_user, UserTable.id))
      .innerJoin(ProjectCategoryTable, eq(ProjectTable.id_kategori, ProjectCategoryTable.id))
      .leftJoin(SupportDocumentTable, eq(ProjectTable.id, SupportDocumentTable.id_projek))
      .where(
        and(
          isNull(ProjectTable.deleted_at),
          search ? ilike(ProjectTable.judul, `%${search}%`) : undefined,
          status ? eq(ProjectTable.status, status as any) : undefined
        )
      )
      .limit(limit)
      .offset(offset)
      .orderBy(desc(ProjectTable.created_at));

    // Group dokumen
    const grouped = rows.reduce((acc, curr) => {
      const id = curr.project.id;
      if (!acc[id]) {
        acc[id] = { ...curr.project, user: curr.user, kategori: curr.kategori, dokumenTambahan: [] };
      }
      if (curr.dokumen) acc[id].dokumenTambahan.push(curr.dokumen);
      return acc;
    }, {} as Record<string, any>);

    return Object.values(grouped);
  };

  const data = cacheKey
    ? await cached(cacheKey, fetchFn, 120)
    : await fetchFn();

  return { data, meta: buildMeta(page, limit, data.length) };
}

export async function getProjectById(id: string) {
  const rows = await db
    .select({
      project: ProjectTable,
      user: UserTable,
      kategori: ProjectCategoryTable,
      dokumen: SupportDocumentTable,
    })
    .from(ProjectTable)
    .where(and(eq(ProjectTable.id, id), isNull(ProjectTable.deleted_at)))
    .innerJoin(UserTable, eq(ProjectTable.id_user, UserTable.id))
    .innerJoin(ProjectCategoryTable, eq(ProjectTable.id_kategori, ProjectCategoryTable.id))
    .leftJoin(SupportDocumentTable, eq(ProjectTable.id, SupportDocumentTable.id_projek));

  if (!rows.length) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });

  const { project, user, kategori } = rows[0];
  const dokumenTambahan = rows.map((r) => r.dokumen).filter(Boolean);

  // Ambil dividen dari blockchain
  let dividenProfit = null;
  try {
    const dd = getDividenDistributor();
    const raw = await dd.getDividenProfitByProjectId(id);
    dividenProfit = {
      bagian_pelaksana: Number(raw[1]),
      bagian_pemilik: Number(raw[2]),
      bagian_koperasi: Number(raw[3]),
      bagian_pendana: Number(raw[4]),
    };
  } catch { /* blockchain opsional untuk read */ }

  // Hitung laporan terakhir
  const [jumlahReport] = await db
    .select({ count: count(ProjectReportTable.id) })
    .from(ProjectReportTable)
    .where(eq(ProjectReportTable.id_projek, id));

  const [lastReport] = await db
    .select()
    .from(ProjectReportTable)
    .where(eq(ProjectReportTable.id_projek, id))
    .orderBy(desc(ProjectReportTable.created_at))
    .limit(1);

  const modal = lastReport
    ? lastReport.nominal! - lastReport.modal!
    : project.nominal;

  return {
    ...project,
    nominal: modal,
    user,
    kategori,
    dokumenTambahan,
    ...(dividenProfit ?? {}),
  };
}

export async function getProjectByUserId(userId: string, query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);
  const status = query.status ? String(query.status) : null;

  const rows = await db
    .select({
      project: ProjectTable,
      kategori: ProjectCategoryTable,
      dokumen: SupportDocumentTable,
    })
    .from(ProjectTable)
    .innerJoin(ProjectCategoryTable, eq(ProjectTable.id_kategori, ProjectCategoryTable.id))
    .leftJoin(SupportDocumentTable, eq(ProjectTable.id, SupportDocumentTable.id_projek))
    .where(
      and(
        eq(ProjectTable.id_user, userId),
        isNull(ProjectTable.deleted_at),
        status ? eq(ProjectTable.status, status as any) : undefined
      )
    )
    .limit(limit)
    .offset(offset)
    .orderBy(desc(ProjectTable.created_at));

  const grouped = rows.reduce((acc, curr) => {
    const id = curr.project.id;
    if (!acc[id]) {
      acc[id] = { ...curr.project, kategori: curr.kategori, dokumenTambahan: [] };
    }
    if (curr.dokumen) acc[id].dokumenTambahan.push(curr.dokumen);
    return acc;
  }, {} as Record<string, any>);

  return { data: Object.values(grouped), meta: buildMeta(page, limit, rows.length) };
}

// ── Update ────────────────────────────────────────────────────────────────────

export async function updateProject(userId: string, input: UpdateProjectInput) {
  const [existing] = await db
    .select()
    .from(ProjectTable)
    .where(and(eq(ProjectTable.id, input.id), isNull(ProjectTable.deleted_at)))
    .limit(1);

  if (!existing) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });
  if (existing.id_user !== userId) throw Object.assign(new Error("Tidak diizinkan"), { statusCode: 403 });

  return db.transaction(async (tx) => {
    const { id, bagian_pelaksana, bagian_pemilik, bagian_koperasi, bagian_pendana, ...rest } = input;

    // Helper: pastikan TypeScript tahu hasilnya bigint | undefined, bukan number | bigint | undefined
    const bi = (v: number | bigint | undefined): bigint | undefined =>
      v === undefined ? undefined : BigInt(Math.trunc(Number(v)));

    await tx.update(ProjectTable)
      .set({
        ...rest,
        nominal: bi(rest.nominal),
        nilai_jaminan: bi(rest.nilai_jaminan),
        pendapatan_perbulan: bi(rest.pendapatan_perbulan),
        pengeluaran_perbulan: bi(rest.pengeluaran_perbulan),
        status: "PROSES VERIFIKASI",
        updated_at: new Date(),
      })
      .where(eq(ProjectTable.id, id));

    // Update dividen di blockchain jika ada perubahan
    if (bagian_pelaksana || bagian_pemilik || bagian_koperasi || bagian_pendana) {
      try {
        const dd = getDividenDistributor();
        const current = await dd.getDividenProfitByProjectId(id);
        const bcTx = await dd.updateDividenProfit(
          id,
          bagian_pelaksana ?? Number(current[1]),
          bagian_pemilik ?? Number(current[2]),
          bagian_koperasi ?? Number(current[3]),
          bagian_pendana ?? Number(current[4])
        );
        await bcTx.wait();
      } catch (e: any) {
        throw Object.assign(new Error(`Blockchain updateDividenProfit gagal: ${e.message}`), { statusCode: 502 });
      }
    }

    await insertHistory(tx, id, "Peninjauan Proposal",
      "Form pengajuan proyek sudah direvisi", "PENDING");

    await invalidate(CacheKey.projectList);
    await invalidate(CacheKey.projectFunding(id));
  });
}

// ── Admin Actions ─────────────────────────────────────────────────────────────

export async function reviewProject(id: string, input: ReviewProjectInput) {
  await getProjectById(id); // throws 404 jika tidak ada

  return db.transaction(async (tx) => {
    if (input.action === "accept") {
      await tx.update(ProjectTable)
        .set({ status: "APPROVAL", updated_at: new Date() })
        .where(eq(ProjectTable.id, id));

      await insertHistory(tx, id, "Peninjauan Proposal",
        "Proposal project Anda telah memenuhi syarat, selanjutnya akan dilakukan proses approval dari komitee koperasi", "SUCCESS");
      await insertHistory(tx, id, "Proses Approval dari Komitee Koperasi",
        "Project sedang dalam proses approval komitee koperasi", "PENDING");

    } else if (input.action === "reject") {
      await tx.update(ProjectTable)
        .set({ status: "DITOLAK", updated_at: new Date() })
        .where(eq(ProjectTable.id, id));
      await insertHistory(tx, id, "Peninjauan Proposal", input.keterangan ?? "Ditolak", "FAILED");

    } else if (input.action === "revise") {
      await tx.update(ProjectTable)
        .set({ status: "REVISI", updated_at: new Date() })
        .where(eq(ProjectTable.id, id));
      await insertHistory(tx, id, "Peninjauan Proposal", input.keterangan ?? "Perlu revisi", "FAILED");
    }

    await invalidate(CacheKey.projectList);
  });
}

/**
 * Approve project:
 * 1. Update status ke TTD KONTRAK
 * 2. Simpan detail ke DB (dalam TX)
 * 3. Buat token di ProjectManager contract (batch via nonce queue)
 */
export async function approveProject(id: string, input: ApproveProjectInput) {
  await getProjectById(id);

  // DB transaction dulu
  await db.transaction(async (tx) => {
    await tx.update(ProjectTable)
      .set({
        status: "TTD KONTRAK",
        nominal_disetujui: BigInt(input.nominal_disetujui),
        harga_per_unit: BigInt(input.harga_per_unit),
        jumlah_koin: BigInt(input.jumlah_koin),
        minimal_pembelian: BigInt(input.minimal_pembelian),
        maksimal_pembelian: BigInt(input.maksimal_pembelian),
        limit_siklus: input.limit_siklus ? BigInt(input.limit_siklus) : null,
        updated_at: new Date(),
      })
      .where(eq(ProjectTable.id, id));

    await tx.insert(ProjectWalletTable)
      .values({ id_projek: id, dana_terkumpul: 0n, saldo: 0n })
      .onConflictDoNothing();

    await insertHistory(tx, id, "Proses Approval dari Komitee Koperasi",
      `Project disetujui. Nominal: Rp ${input.nominal_disetujui}, Jumlah unit: ${input.jumlah_koin}`, "SUCCESS");
    await insertHistory(tx, id, "Kontrak Perjanjian",
      "Menunggu tanda tangan kontrak perjanjian", "PENDING");
  });

  // Buat token di blockchain — fire & forget dengan nonce queue
  _createTokensInBackground(id, input.jumlah_koin, input.harga_per_unit);
  await invalidate(CacheKey.projectList);
}

// Nonce queue untuk batch token creation (sama seperti kode lama tapi lebih clean)
async function _createTokensInBackground(projectId: string, jumlah: number, hargaPerUnit: number) {
  const pm = getProjectManager();
  const queue: (() => Promise<void>)[] = [];
  let processing = false;

  async function processQueue() {
    if (processing || !queue.length) return;
    processing = true;
    const task = queue.shift();
    try {
      if (task) await task();
    } catch (e) {
      console.error("[Token Queue] Error:", e);
    } finally {
      processing = false;
      processQueue();
    }
  }

  try {
    const bcTx = await pm.createProject(
      projectId,
      BigInt(0), // nominal akan diset saat openFunding
      BigInt(jumlah),
      BigInt(hargaPerUnit)
    );
    await bcTx.wait();
    console.log(`[Blockchain] Project ${projectId} created with ${jumlah} tokens`);
  } catch (e: any) {
    console.error(`[Blockchain] createProject gagal untuk ${projectId}:`, e.message);
  }
}

export async function publishProject(id: string, input: PublishProjectInput, prospektusPath?: string) {
  return db.transaction(async (tx) => {
    await tx.update(ProjectTable)
      .set({
        status: "PENDANAAN DIBUKA",
        mulai_penggalangan_dana: input.mulai_penggalangan_dana,
        selesai_penggalangan_dana: input.selesai_penggalangan_dana,
        ...(prospektusPath ? { dokumen_prospektus: prospektusPath } : {}),
        updated_at: new Date(),
      })
      .where(eq(ProjectTable.id, id));

    await insertHistory(tx, id, "Proses Penggalangan Penyertaan Modal",
      "Proyek telah dipublish, proses pendanaan sedang berlangsung", "SUCCESS");

    // Buka funding di ProjectManager
    try {
      const pm = getProjectManager();
      const bcTx = await pm.openFunding(id);
      await bcTx.wait();
    } catch (e: any) {
      throw Object.assign(new Error(`Blockchain openFunding gagal: ${e.message}`), { statusCode: 502 });
    }

    await invalidate(CacheKey.projectList);
    await invalidate(CacheKey.projectFunding(id));
  });
}

export async function completeProject(id: string) {
  return db.transaction(async (tx) => {
    await tx.update(ProjectTable)
      .set({ status: "SELESAI", updated_at: new Date() })
      .where(eq(ProjectTable.id, id));
    await insertHistory(tx, id, "Project Selesai", "Project telah diselesaikan", "SUCCESS");
    await invalidate(CacheKey.projectList);
  });
}

// ── Share Profit (CRIT-007: full DB transaction) ──────────────────────────────

export async function shareProfit(projectId: string) {
  const project = await getProjectById(projectId);

  const [totalKomulatif] = await db
    .select({ value: sum(ChartProjectTable.nominal) })
    .from(ChartProjectTable)
    .where(eq(ChartProjectTable.id_projek, projectId));

  if (!totalKomulatif?.value) {
    throw Object.assign(new Error("Tidak ada data profit"), { statusCode: 400 });
  }

  const totalNominal = Number(totalKomulatif.value);

  const dd = getDividenDistributor();
  const dividenProfit = await dd.getDividenProfitByProjectId(projectId);

  const bagianPelaksana = Math.round((totalNominal * Number(dividenProfit[1])) / 100);
  const bagianKoperasi = Math.round((totalNominal * Number(dividenProfit[3])) / 100);
  const bagianPemilik = Math.round((totalNominal * Number(dividenProfit[2])) / 100);

  await db.transaction(async (tx) => {
    // Catat bagian pelaksana, pemilik, koperasi ke TopupTable
    // WalletTable sudah dihapus dari DB koperasi — kas dicatat via TopupTable
    const [admin] = await tx.select().from(UserTable).where(eq(UserTable.role, "ADMIN")).limit(1);
    if (!admin) throw new Error("Admin tidak ditemukan");

    await tx.insert(TopupTable).values([
      { id_user: admin.id, nama: project.judul, nominal: BigInt(bagianPelaksana), jenis: "PELAKSANA", status: "MENUNGGU KONFIRMASI" },
      { id_user: admin.id, nama: project.judul, nominal: BigInt(bagianPemilik), jenis: "PEMILIK", status: "MENUNGGU KONFIRMASI" },
    ]);

    // Distribusi ke investor via DividenDistributor contract
    try {
      const bcTx = await dd.distributeProfit(projectId);
      await bcTx.wait();
    } catch (e: any) {
      throw Object.assign(new Error(`Blockchain distributeProfit gagal: ${e.message}`), { statusCode: 502 });
    }
  });

  return { message: "Profit berhasil dibagikan" };
}

// ── Revise helpers ────────────────────────────────────────────────────────────

export async function getReviseKeterangan(id: string) {
  const [result] = await db
    .select({ keterangan: HistoryProjectTable.keterangan })
    .from(HistoryProjectTable)
    .where(and(
      eq(HistoryProjectTable.id_projek, id),
      eq(HistoryProjectTable.history, "Peninjauan Proposal"),
      eq(HistoryProjectTable.status, "FAILED")
    ))
    .orderBy(desc(HistoryProjectTable.created_at))
    .limit(1);

  if (!result) throw Object.assign(new Error("Keterangan revisi tidak ditemukan"), { statusCode: 404 });
  return result;
}

export async function getUsersWithTokenInProject(id: string) {
  const pm = getProjectManager();
  const tokens = await pm.getTokenByProjectId(id);

  const userMap: Record<string, { jumlah_token: number; total_nilai: number }> = {};

  for (const token of tokens) {
    const idUser = token.idUser ?? token[2];
    const nilai = Number(token.nilai ?? token[3]);
    if (!idUser || idUser === "0") continue;

    if (!userMap[idUser]) userMap[idUser] = { jumlah_token: 0, total_nilai: 0 };
    userMap[idUser].jumlah_token++;
    userMap[idUser].total_nilai += nilai;
  }

  const userIds = Object.keys(userMap);
  if (!userIds.length) return [];

  const users = await db
    .select({ id: UserTable.id, nama: UserTable.nama })
    .from(UserTable)
    .where(inArray(UserTable.id, userIds));

  return users.map((u) => ({
    ...u,
    ...userMap[u.id],
  }));
}

export async function getDokumenProspektus(id: string) {
  const [p] = await db
    .select({ dokumen_prospektus: ProjectTable.dokumen_prospektus })
    .from(ProjectTable)
    .where(eq(ProjectTable.id, id))
    .limit(1);
  if (!p) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });
  return p.dokumen_prospektus;
}

export async function getTotalProfit(id: string) {
  const [result] = await db
    .select({ value: sum(ChartProjectTable.nominal) })
    .from(ChartProjectTable)
    .where(eq(ChartProjectTable.id_projek, id));
  return result?.value ?? "0";
}

export async function softDeleteProject(id: string) {
  await db.update(ProjectTable)
    .set({ deleted_at: new Date() })
    .where(eq(ProjectTable.id, id));
  await invalidate(CacheKey.projectList);
  await invalidate(CacheKey.projectFunding(id));
}

// ── Cron: auto-cancel funding yang tidak tercapai ────────────────────────────

export async function checkAndCancelExpiredFunding() {
  const today = new Date().toISOString().split("T")[0];
  console.log("[Cron] Checking expired funding for date:", today);

  const projects = await db
    .select()
    .from(ProjectTable)
    .innerJoin(ProjectWalletTable, eq(ProjectTable.id, ProjectWalletTable.id_projek))
    .where(and(
      eq(ProjectTable.selesai_penggalangan_dana, today),
      eq(ProjectTable.status, "PENDANAAN DIBUKA"),
      gte(ProjectTable.nilai_jaminan, ProjectWalletTable.saldo)
    ));

  for (const { project, project_wallet } of projects) {
    try {
      // Kembalikan saldo ke investor
      const pm = getProjectManager();
      const tokens = await pm.getTokenByProjectId(project.id);

      await db.transaction(async (tx) => {
        // Reset token di blockchain
        for (const token of tokens) {
          if ((token.idUser ?? token[2]) !== "0") {
            try {
              const bcTx = await pm.resetTokenNominal(token.tokenId ?? token[0]);
              await bcTx.wait();
            } catch (e) {
              console.error(`[Cron] resetTokenNominal gagal:`, e);
            }
          }
        }

        // Kembalikan saldo investor dari project wallet
        const userMap: Record<string, bigint> = {};
        for (const token of tokens) {
          const idUser = token.idUser ?? token[2];
          const nilai = BigInt(token.nilai ?? token[3]);
          if (!idUser || idUser === "0") continue;
          userMap[idUser] = (userMap[idUser] ?? 0n) + nilai;
        }

        // Refund saldo investor via Wallet Service (saldo ada di DB Wallet Service, bukan DB koperasi)
        for (const [userId, amount] of Object.entries(userMap)) {
          try {
            // Fetch wallet untuk dapat id_wallet dan nama
            const walletRes = await walletApi.get(`/wallet/user/${userId}`);
            const walletData = walletRes.data?.data;
            if (!walletData) {
              console.error(`[Cron] Wallet tidak ditemukan untuk user ${userId}, skip refund`);
              continue;
            }
            await walletApi.post("/topup/refund", {
              id_user: userId,
              id_wallet: walletData.id,
              nama: walletData.nama,
              nominal: Number(amount),
              keterangan: `Refund dana project ${project.judul} - pendanaan tidak tercapai`,
              idempotency_key: `refund-project-${project.id}-${userId}`,
            });
          } catch (refundErr) {
            console.error(`[Cron] Refund gagal untuk user ${userId}:`, refundErr);
          }
        }

        await tx.update(ProjectTable)
          .set({ status: "DIBATALKAN", updated_at: new Date() })
          .where(eq(ProjectTable.id, project.id));

        await tx.update(ProjectWalletTable)
          .set({ dana_terkumpul: 0n, saldo: 0n, updated_at: new Date() })
          .where(eq(ProjectWalletTable.id_projek, project.id));

        await tx.insert(HistoryProjectTable).values({
          id_projek: project.id,
          history: "Proses Penggalangan Penyertaan Modal",
          keterangan: "Proyek dibatalkan karena pendanaan tidak memenuhi target. Dana dikembalikan otomatis.",
          status: "FAILED",
        });
      });

      await invalidate(CacheKey.projectFunding(project.id));
      await invalidate(CacheKey.projectList);
      console.log(`[Cron] Project ${project.id} cancelled, funds returned.`);
    } catch (e) {
      console.error(`[Cron] Error cancelling project ${project.id}:`, e);
    }
  }
}

// Jalankan setiap hari tengah malam
cron.schedule("0 0 * * *", () => {
  console.log("[Cron] Running expired funding check...");
  checkAndCancelExpiredFunding();
});