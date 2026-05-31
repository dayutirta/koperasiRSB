import { asc, eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { HistoryProjectTable } from "../../db/schema.js";

export async function getHistoryByProjectId(projectId: string) {
  const rows = await db
    .select()
    .from(HistoryProjectTable)
    .where(eq(HistoryProjectTable.id_projek, projectId))
    .orderBy(asc(HistoryProjectTable.created_at));

  if (!rows.length) throw Object.assign(new Error("History tidak ditemukan"), { statusCode: 404 });
  return rows;
}
