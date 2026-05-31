import { desc, eq, ilike } from "drizzle-orm";
import { db } from "../../config/database.js";
import {
  ProjectWalletTable, ProjectTable, UserTable,
  HistoryProjectWalletTable,
} from "../../db/schema.js";
import { z } from "zod";

export const TransferSaldoSchema = z.object({
  id_projek: z.string().uuid(),
  nominal: z.number({ coerce: true }).int().min(1, "Nominal harus lebih dari 0"),
  deskripsi: z.string().min(5, "Deskripsi wajib diisi"),
});

export type TransferSaldoInput = z.infer<typeof TransferSaldoSchema>;

export async function getAllProjectWallet(search?: string) {
  const rows = await db
    .select({ wallet: ProjectWalletTable, project: ProjectTable, user: UserTable })
    .from(ProjectWalletTable)
    .innerJoin(ProjectTable, eq(ProjectWalletTable.id_projek, ProjectTable.id))
    .innerJoin(UserTable, eq(ProjectTable.id_user, UserTable.id))
    .where(search ? ilike(ProjectTable.judul, `%${search}%`) : undefined)
    .orderBy(desc(ProjectWalletTable.created_at));

  if (!rows.length) throw Object.assign(new Error("Project wallet tidak ditemukan"), { statusCode: 404 });

  // Group untuk menghindari duplikat
  const grouped = rows.reduce((acc, curr) => {
    const id = curr.wallet.id;
    if (!acc[id]) acc[id] = { ...curr.wallet, project: curr.project, user: curr.user };
    return acc;
  }, {} as Record<string, any>);

  return Object.values(grouped);
}

export async function getProjectWalletByProjectId(projectId: string) {
  const [wallet] = await db
    .select()
    .from(ProjectWalletTable)
    .where(eq(ProjectWalletTable.id_projek, projectId))
    .limit(1);

  if (!wallet) throw Object.assign(new Error("Project wallet tidak ditemukan"), { statusCode: 404 });
  return wallet;
}

/**
 * CRIT-007: Transfer saldo keluar dari project wallet — atomic transaction.
 * Dipakai untuk pencairan dana operasional project ke pelaksana.
 */
export async function transferSaldoProject(input: TransferSaldoInput, buktiBayarPath?: string) {
  return db.transaction(async (tx) => {
    // Lock row
    const [wallet] = await tx
      .select()
      .from(ProjectWalletTable)
      .where(eq(ProjectWalletTable.id_projek, input.id_projek))
      .limit(1)
      .for("update");

    if (!wallet) throw Object.assign(new Error("Project wallet tidak ditemukan"), { statusCode: 404 });

    const nominal = BigInt(input.nominal);
    if (wallet.saldo! < nominal) {
      throw Object.assign(new Error("Saldo project tidak mencukupi"), { statusCode: 400 });
    }

    const newSaldo = wallet.saldo! - nominal;

    await tx
      .update(ProjectWalletTable)
      .set({ saldo: newSaldo, updated_at: new Date() })
      .where(eq(ProjectWalletTable.id_projek, input.id_projek));

    await tx.insert(HistoryProjectWalletTable).values({
      id_project_wallet: wallet.id,
      nominal,
      dana_tersisa: newSaldo,
      deskripsi: input.deskripsi,
      bukti_transfer: buktiBayarPath ?? null,
    });

    return { message: "Transfer saldo berhasil", saldo_tersisa: newSaldo.toString() };
  });
}
