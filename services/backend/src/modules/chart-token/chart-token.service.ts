import { eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { ProjectTable } from "../../db/schema.js";
import { getProjectManager } from "../../config/blockchain.js";

/** Chart token terbaru (latest) milik user di project tertentu */
export async function getLatestChartToken(userId: string, projectId: string) {
  const pm = getProjectManager();
  const chartToken = await pm.getLatestChartTokenByUserIdAndProjectId(userId, projectId);

  if (!chartToken?.nominal) return null;

  const [project] = await db
    .select({ nominal_disetujui: ProjectTable.nominal_disetujui })
    .from(ProjectTable)
    .where(eq(ProjectTable.id, projectId))
    .limit(1);

  if (!project?.nominal_disetujui) {
    throw Object.assign(new Error("Project tidak ditemukan atau nominal belum disetujui"), { statusCode: 404 });
  }

  const nominal = Number(chartToken.nominal);
  const persentase = ((nominal / Number(project.nominal_disetujui)) * 100).toFixed(2);

  return { perubahan: nominal, persentase };
}

/** Semua chart token milik user di project tertentu */
export async function getChartTokensByUserAndProject(userId: string, projectId: string) {
  const pm = getProjectManager();
  const tokens = await pm.getChartTokensByUserIdAndProjectId(userId, projectId);

  if (!tokens?.length) throw Object.assign(new Error("Chart token tidak ditemukan"), { statusCode: 404 });

  return tokens.map((t: any) => ({
    id: t.chartTokenId,
    id_user: t.idUser,
    id_projek: t.idProjek,
    nominal: Number(t.nominal),
  }));
}

/** Monthly aggregate chart token untuk semua project milik user (dashboard) */
export async function getMonthlyChartTokenByUserId(userId: string) {
  const pm = getProjectManager();
  const tokens = await pm.getAllChartTokensByUserId(userId);

  if (!tokens?.length) throw Object.assign(new Error("Chart token tidak ditemukan"), { statusCode: 404 });

  // Group by bulan + tahun (sama persis dengan kode lama)
  const monthly = tokens.reduce((acc: any[], token: any) => {
    const date = new Date(Number(token.createdAt) * 1000);
    const month = date.getMonth() + 1;
    const year = date.getFullYear();

    const existing = acc.find((item) => item.month === month && item.year === year);
    if (existing) {
      existing.sum_nominal += Number(token.nominal);
    } else {
      acc.push({ month, year, sum_nominal: Number(token.nominal) });
    }
    return acc;
  }, []);

  return monthly;
}
