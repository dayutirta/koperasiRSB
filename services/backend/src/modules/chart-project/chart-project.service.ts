import { eq, sql, sum } from "drizzle-orm";
import { db } from "../../config/database.js";
import { ChartProjectTable, ProjectTable, UserTable } from "../../db/schema.js";
import { z } from "zod";

export const AddChartProjectSchema = z.object({
  id_projek: z.string().uuid(),
  nominal: z.number({ coerce: true }).int().min(1),
});

export type AddChartProjectInput = z.infer<typeof AddChartProjectSchema>;

/** Data chart profit per-entry untuk project tertentu */
export async function getChartProjectById(projectId: string) {
  const rows = await db
    .select({ chart: ChartProjectTable, project: ProjectTable })
    .from(ChartProjectTable)
    .innerJoin(ProjectTable, eq(ChartProjectTable.id_projek, ProjectTable.id))
    .where(eq(ChartProjectTable.id_projek, projectId));

  return rows.map((r) => ({ ...r.chart, project: r.project }));
}

/** Data chart profit bulanan (monthly aggregate) per user — untuk dashboard investor */
export async function getMonthlyChartByUserId(userId: string) {
  const rows = await db
    .select({
      month: sql<number>`extract(month from ${ChartProjectTable.created_at})`.as("month"),
      year: sql<number>`extract(year from ${ChartProjectTable.created_at})`.as("year"),
      sum_nominal: sum(ChartProjectTable.nominal).as("sum_nominal"),
    })
    .from(ChartProjectTable)
    .innerJoin(ProjectTable, eq(ChartProjectTable.id_projek, ProjectTable.id))
    .innerJoin(UserTable, eq(ProjectTable.id_user, UserTable.id))
    .where(eq(UserTable.id, userId))
    .groupBy(
      sql`extract(year from ${ChartProjectTable.created_at})`,
      sql`extract(month from ${ChartProjectTable.created_at})`
    );

  return rows;
}

/** Tambah data chart profit — dipanggil dari project.service saat share profit */
export async function addChartProject(input: AddChartProjectInput) {
  const [result] = await db
    .insert(ChartProjectTable)
    .values({ id_projek: input.id_projek, nominal: BigInt(input.nominal) })
    .returning();
  return result;
}
