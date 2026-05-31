import { eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { ProjectTable } from "../../db/schema.js";
import { getProjectManager } from "../../config/blockchain.js";

/**
 * Riwayat perubahan nilai token milik user di project tertentu.
 * Mengambil data dari blockchain via ProjectManager contract.
 */
export async function getHistoryTokenByUserAndProject(userId: string, projectId: string) {
  const [project] = await db
    .select({ nominal_disetujui: ProjectTable.nominal_disetujui })
    .from(ProjectTable)
    .where(eq(ProjectTable.id, projectId))
    .limit(1);

  if (!project?.nominal_disetujui) {
    throw Object.assign(
      new Error("Project tidak ditemukan atau nominal belum disetujui"),
      { statusCode: 404 }
    );
  }

  const pm = getProjectManager();
  const chartTokens = await pm.getChartTokensByUserIdAndProjectId(userId, projectId);

  if (!chartTokens?.length) {
    throw Object.assign(new Error("Riwayat token tidak ditemukan"), { statusCode: 404 });
  }

  const results = [];
  for (const chartToken of chartTokens) {
    const historyToken = await pm.getHistoryTokenByChartTokenId(chartToken.chartTokenId);
    if (!historyToken) continue;

    const persentase = (
      (Number(chartToken.nominal) / Number(project.nominal_disetujui)) * 100
    ).toFixed(2);

    results.push({
      nilai: Number(historyToken.totalNilai),
      perubahan: Number(chartToken.nominal),
      persentase,
      total_nominal_token: Number(await pm.getTotalNominalToken(userId, projectId)),
      created_at: new Date(Number(historyToken.createdAt) * 1000),
    });
  }

  return results;
}
