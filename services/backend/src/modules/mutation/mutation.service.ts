import { and, desc, eq, ilike, or, sum } from "drizzle-orm";
import { db } from "../../config/database.js";
import {
  ChartProjectTable, ProjectMutationReportTable,
  ProjectTable, UserTable,
} from "../../db/schema.js";
import { getProjectManager } from "../../config/blockchain.js";
import { z } from "zod";

export const CreateMutationSchema = z.object({
  id_projek: z.string().uuid(),
  judul: z.string().min(3).max(255),
  pemasukan: z.number({ coerce: true }).int().min(0),
  pengeluaran: z.number({ coerce: true }).int().min(0),
  laporan: z.string().min(10),
});

export type CreateMutationInput = z.infer<typeof CreateMutationSchema>;

/**
 * CRIT-007: createMutation — DB transaction untuk insert mutasi + chart project.
 * Setelah DB commit → hitung nilai token tiap investor → addChartToken ke blockchain.
 *
 * Logic dividen (sama persis dengan kode lama):
 *   totalNilai  = (totalKomulatif / modal) * nilaiToken * (bagian_pendana/100) + nilaiToken
 *   totalNominal = (totalKomulatif / modal) * nilaiToken * (bagian_pendana/100)
 */
export async function createMutation(input: CreateMutationInput, laporanPath?: string) {
  // Validasi project ada dan BERJALAN
  const [project] = await db
    .select()
    .from(ProjectTable)
    .where(eq(ProjectTable.id, input.id_projek))
    .limit(1);

  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });
  if (!project.report_progress) {
    throw Object.assign(new Error("Report progress project belum diset"), { statusCode: 400 });
  }

  const chartValue = input.pemasukan - input.pengeluaran;

  // DB transaction — insert mutasi + chart project
  await db.transaction(async (tx) => {
    await tx.insert(ProjectMutationReportTable).values({
      id_projek: input.id_projek,
      judul: input.judul,
      pemasukan: BigInt(input.pemasukan),
      pengeluaran: BigInt(input.pengeluaran),
      laporan: input.laporan,
    });

    await tx.insert(ChartProjectTable).values({
      id_projek: input.id_projek,
      nominal: BigInt(chartValue),
    });
  });

  // Hitung & kirim chart token ke blockchain — fire and forget
  _processChartTokensInBackground(input.id_projek, chartValue, project);

  return { message: "Laporan mutasi berhasil dikirim" };
}

async function _processChartTokensInBackground(
  projectId: string,
  chartValue: number,
  project: typeof ProjectTable.$inferSelect
) {
  try {
    const pm = getProjectManager();

    // Ambil semua token project dari blockchain
    const tokens = await pm.getTokenByProjectId(projectId);

    // Ambil total kumulatif profit dari DB
    const [totalKomulatif] = await db
      .select({ value: sum(ChartProjectTable.nominal) })
      .from(ChartProjectTable)
      .where(eq(ChartProjectTable.id_projek, projectId));

    if (!totalKomulatif?.value || !project.nominal_disetujui) return;

    // Ambil bagian pendana dari DividenDistributor
    const dividenProfit = await pm.getDividenProfitByProjectId(projectId);
    const bagianPendana = Number(dividenProfit?.pendana ?? dividenProfit?.[4] ?? 0);

    if (!bagianPendana) {
      console.error(`[Mutation] bagian_pendana = 0 untuk project ${projectId}`);
      return;
    }

    // Group token per investor — hitung nilai masing-masing
    const grouped: Record<string, { id_user: string; totalNilai: number; totalNominal: number }> = {};

    for (const token of tokens) {
      const id_user = token.idUser ?? token[2];
      const nilai = parseFloat(token.nilai ?? token[3]);
      if (!id_user || id_user === "0" || isNaN(nilai)) continue;

      const totalNilai =
        (Number(totalKomulatif.value) / Number(project.nominal_disetujui)) *
        nilai * (bagianPendana / 100) + nilai;

      const totalNominal =
        (Number(totalKomulatif.value) / Number(project.nominal_disetujui)) *
        nilai * (bagianPendana / 100);

      if (grouped[id_user]) {
        grouped[id_user].totalNilai += Math.round(totalNilai);
        grouped[id_user].totalNominal += Math.round(totalNominal);
      } else {
        grouped[id_user] = {
          id_user,
          totalNilai: Math.round(totalNilai),
          totalNominal: Math.round(totalNominal),
        };
      }
    }

    // Kirim addChartToken ke blockchain per investor (nonce queue)
    for (const group of Object.values(grouped)) {
      try {
        const bcTx = await pm.addChartToken(
          group.id_user,
          projectId,
          group.totalNominal,
          group.totalNilai
        );
        await bcTx.wait();
        console.log(`[Mutation] ChartToken updated for user ${group.id_user}`);
      } catch (e: any) {
        console.error(`[Mutation] addChartToken gagal untuk user ${group.id_user}:`, e.message);
      }
    }
  } catch (e: any) {
    console.error(`[Mutation] Background process gagal:`, e.message);
  }
}

export async function getAllMutations(search?: string) {
  const rows = await db
    .select({ mutation: ProjectMutationReportTable, project: ProjectTable })
    .from(ProjectMutationReportTable)
    .innerJoin(ProjectTable, eq(ProjectTable.id, ProjectMutationReportTable.id_projek))
    .where(
      search
        ? or(
            ilike(ProjectTable.judul, `%${search}%`),
            ilike(ProjectMutationReportTable.judul, `%${search}%`)
          )
        : undefined
    )
    .orderBy(desc(ProjectMutationReportTable.created_at));

  if (!rows.length) throw Object.assign(new Error("Mutasi tidak ditemukan"), { statusCode: 404 });

  return rows.reduce((acc, curr) => {
    const id = curr.mutation.id;
    if (!acc[id]) acc[id] = { ...curr.mutation, project: curr.project };
    return acc;
  }, {} as Record<string, any>);
}

export async function getMutationById(id: string) {
  const [mutation] = await db
    .select()
    .from(ProjectMutationReportTable)
    .where(eq(ProjectMutationReportTable.id, id))
    .limit(1);

  if (!mutation) throw Object.assign(new Error("Mutasi tidak ditemukan"), { statusCode: 404 });
  return mutation;
}

export async function getMutationsByProjectId(projectId: string) {
  const [project] = await db
    .select({ report_progress: ProjectTable.report_progress })
    .from(ProjectTable)
    .where(eq(ProjectTable.id, projectId))
    .limit(1);

  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });

  const mutations = await db
    .select()
    .from(ProjectMutationReportTable)
    .where(eq(ProjectMutationReportTable.id_projek, projectId))
    .orderBy(desc(ProjectMutationReportTable.created_at));

  const reportFrequency = project.report_progress ? parseInt(project.report_progress) : null;

  return { mutations, reportFrequency };
}
