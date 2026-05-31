import { db } from "../../config/database.js";
import {
  ProjectTable, UserTable, SignatureAdminTable, HistoryProjectTable,
} from "../../db/schema.js";
import { desc, eq } from "drizzle-orm";
import { getProjectManager } from "../../config/blockchain.js";
import { z } from "zod";

export const CreateAgreementLetterSchema = z.object({
  id_projek: z.string().uuid(),
  tanda_tangan: z.string().min(1, "Tanda tangan pemilik wajib diisi"),
});

export type CreateAgreementLetterInput = z.infer<typeof CreateAgreementLetterSchema>;

function formatTimestamp(timestamp: string): string {
  try {
    return new Date(parseInt(timestamp) * 1000).toISOString();
  } catch {
    return timestamp;
  }
}

function mapAgreement(a: any) {
  return {
    idProjek: a.idProjek,
    idUser: a.idUser,
    namaProyek: a.namaProyek,
    namaPetugas: a.namaPetugas,
    alamatPetugas: a.alamatPetugas,
    namaPemilikProyek: a.namaPemilikProyek,
    nik: a.nik,
    noHp: a.noHp,
    alamat: a.alamat,
    signature: a.signature,
    tandaTangan: a.tandaTangan,
    nominalDisetujui: a.nominalDisetujui.toString(),
    createdAt: formatTimestamp(a.createdAt.toString()),
  };
}

/**
 * Buat surat perjanjian — kirim ke blockchain (ProjectManager).
 * TTD admin diambil dari DB, TTD pemilik dari input.
 * CRIT-007: history project di-insert dalam DB transaction setelah blockchain confirm.
 */
export async function createAgreementLetter(input: CreateAgreementLetterInput) {
  const pm = getProjectManager();

  // Ambil project
  const [project] = await db
    .select()
    .from(ProjectTable)
    .where(eq(ProjectTable.id, input.id_projek))
    .limit(1);
  if (!project) throw Object.assign(new Error("Project tidak ditemukan"), { statusCode: 404 });

  // Ambil pemilik project
  const [owner] = await db
    .select()
    .from(UserTable)
    .where(eq(UserTable.id, project.id_user))
    .limit(1);
  if (!owner) throw Object.assign(new Error("Pemilik project tidak ditemukan"), { statusCode: 404 });

  // Ambil admin
  const [admin] = await db
    .select()
    .from(UserTable)
    .where(eq(UserTable.role, "ADMIN"))
    .limit(1);
  if (!admin) throw Object.assign(new Error("Admin tidak ditemukan"), { statusCode: 404 });

  // Ambil tanda tangan admin terbaru
  const [adminSignature] = await db
    .select()
    .from(SignatureAdminTable)
    .where(eq(SignatureAdminTable.id_user, admin.id))
    .orderBy(desc(SignatureAdminTable.created_at))
    .limit(1);
  if (!adminSignature?.signature) {
    throw Object.assign(new Error("Tanda tangan admin belum tersedia"), { statusCode: 404 });
  }

  // Kirim ke blockchain
  const bcTx = await pm.createAgreementLetter(
    input.id_projek,
    owner.id,
    project.judul ?? "",
    admin.nama ?? "",
    admin.alamat ?? "",
    owner.nama ?? "",
    owner.nik ?? "",
    owner.no_hp ?? "",
    owner.alamat ?? "",
    adminSignature.signature,
    input.tanda_tangan,
    BigInt(project.nominal_disetujui ?? 0)
  );
  await bcTx.wait();

  // DB: insert history dalam transaction
  await db.transaction(async (tx) => {
    await tx.insert(HistoryProjectTable).values([
      {
        id_projek: input.id_projek,
        history: "Kontrak Perjanjian",
        keterangan: "Kontrak perjanjian sudah ditandatangani oleh pemilik proyek dan admin",
        status: "SUCCESS",
      },
      {
        id_projek: input.id_projek,
        history: "Proses Penggalangan Penyertaan Modal",
        keterangan: "Menunggu proyek dipublish",
        status: "PENDING",
      },
    ]);
  });

  return {
    projectId: input.id_projek,
    adminSignature: adminSignature.signature,
    ownerSignature: input.tanda_tangan,
    timestamp: Date.now(),
  };
}

export async function getAllAgreementLetters(search?: string) {
  const pm = getProjectManager();
  const agreements = await pm.getAllAgreement();

  if (!agreements?.length) {
    throw Object.assign(new Error("Surat perjanjian tidak ditemukan"), { statusCode: 404 });
  }

  let result = agreements.map(mapAgreement);

  if (search) {
    result = result.filter((a: any) =>
      a.namaPemilikProyek.toLowerCase().includes(search.toLowerCase())
    );
  }

  return result;
}

export async function getAgreementByProjectId(projectId: string) {
  const pm = getProjectManager();
  const agreements = await pm.getAgreementByProjectId(projectId);

  if (!agreements?.length) {
    throw Object.assign(new Error("Surat perjanjian tidak ditemukan untuk project ini"), { statusCode: 404 });
  }

  return agreements.map(mapAgreement);
}
