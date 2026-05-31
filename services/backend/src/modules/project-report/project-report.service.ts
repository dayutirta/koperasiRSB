import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "../../config/database.js";
import {
  ProjectCategoryTable, ProjectReportTable,
  ProjectTable, SupportDocumentTable, UserTable,
} from "../../db/schema.js";
import { z } from "zod";

export const CreateProjectReportSchema = z.object({
  id_projek: z.string().uuid(),
  judul: z.string().min(3).max(255),
  jenis_laporan: z.enum(["UNTUNG", "RUGI"]),
  modal: z.number({ coerce: true }).int().min(0),
  nominal: z.number({ coerce: true }).int().min(0),
});

export type CreateProjectReportInput = z.infer<typeof CreateProjectReportSchema>;

/**
 * CRIT-007: Insert laporan keuangan + update siklus project (integer, bukan enum string).
 * MED-003: siklus pakai kolom `siklus_aktif` bigint, bukan status enum "BERJALAN SIKLUS X".
 */
export async function createProjectReport(input: CreateProjectReportInput) {
  const [project] = await db
    .select()
    .from(ProjectTable)
    .where(eq(ProjectTable.id, input.id_projek))
    .limit(1);

  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });

  return db.transaction(async (tx) => {
    await tx.insert(ProjectReportTable).values({
      id_projek: input.id_projek,
      judul: input.judul,
      jenis_laporan: input.jenis_laporan,
      modal: BigInt(input.modal),
      nominal: BigInt(input.nominal),
    });

    // Increment siklus_aktif — integer, bukan enum string (MED-003)
    const currentSiklus = Number(project.siklus_aktif ?? 0);
    const limitSiklus = project.limit_siklus ? Number(project.limit_siklus) : null;

    if (!limitSiklus || currentSiklus < limitSiklus) {
      await tx.update(ProjectTable)
        .set({
          siklus_aktif: BigInt(currentSiklus + 1),
          updated_at: new Date(),
        })
        .where(eq(ProjectTable.id, input.id_projek));
    }

    return { message: "Laporan berhasil dikirim", siklus: currentSiklus + 1 };
  });
}

export async function getAllProjectReports(search?: string) {
  const rows = await db
    .select({
      user: UserTable,
      project: ProjectTable,
      kategori: ProjectCategoryTable,
      supportDocument: SupportDocumentTable,
      projectReport: ProjectReportTable,
    })
    .from(ProjectReportTable)
    .innerJoin(ProjectTable, eq(ProjectTable.id, ProjectReportTable.id_projek))
    .innerJoin(UserTable, eq(UserTable.id, ProjectTable.id_user))
    .innerJoin(ProjectCategoryTable, eq(ProjectTable.id_kategori, ProjectCategoryTable.id))
    .leftJoin(SupportDocumentTable, eq(ProjectTable.id, SupportDocumentTable.id_projek))
    .where(
      search
        ? or(
            ilike(UserTable.nama, `%${search}%`),
            ilike(ProjectTable.judul, `%${search}%`),
            ilike(ProjectReportTable.judul, `%${search}%`)
          )
        : undefined
    )
    .orderBy(desc(ProjectReportTable.created_at));

  // Group dokumen per laporan
  return Object.values(
    rows.reduce((acc, curr) => {
      const id = curr.projectReport.id;
      if (!acc[id]) {
        acc[id] = {
          ...curr.projectReport,
          project: {
            ...curr.project,
            user: curr.user,
            kategori: curr.kategori,
            dokumenTambahan: curr.supportDocument ? [curr.supportDocument] : [],
          },
        };
      } else if (curr.supportDocument) {
        acc[id].project.dokumenTambahan.push(curr.supportDocument);
      }
      return acc;
    }, {} as Record<string, any>)
  );
}

export async function getProjectReportById(id: string) {
  const [report] = await db
    .select()
    .from(ProjectReportTable)
    .where(eq(ProjectReportTable.id, id))
    .limit(1);

  if (!report) throw Object.assign(new Error("Laporan tidak ditemukan"), { statusCode: 404 });
  return report;
}

export async function getProjectReportsByProjectId(projectId: string, jenis?: "UNTUNG" | "RUGI") {
  const [project] = await db
    .select({ id: ProjectTable.id })
    .from(ProjectTable)
    .where(eq(ProjectTable.id, projectId))
    .limit(1);

  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });

  const reports = await db
    .select()
    .from(ProjectReportTable)
    .where(
      and(
        eq(ProjectReportTable.id_projek, projectId),
        jenis ? eq(ProjectReportTable.jenis_laporan, jenis) : undefined
      )
    )
    .orderBy(desc(ProjectReportTable.created_at));

  return { projectReport: reports, canUploadReport: true };
}
