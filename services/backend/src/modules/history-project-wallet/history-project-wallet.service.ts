import { desc, eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { HistoryProjectWalletTable, ProjectWalletTable } from "../../db/schema.js";
import { z } from "zod";

export const CreateHistoryProjectWalletSchema = z.object({
  id_project_wallet: z.string().uuid(),
  nominal: z.number({ coerce: true }).int().min(1, "Nominal harus lebih dari 0"),
  dana_tersisa: z.number({ coerce: true }).int().min(0),
  deskripsi: z.string().min(1, "Deskripsi wajib diisi"),
});

export type CreateHistoryProjectWalletInput = z.infer<typeof CreateHistoryProjectWalletSchema>;

export async function getHistoryByProjectWalletId(projectWalletId: string) {
  const rows = await db
    .select()
    .from(HistoryProjectWalletTable)
    .where(eq(HistoryProjectWalletTable.id_project_wallet, projectWalletId))
    .orderBy(desc(HistoryProjectWalletTable.created_at));

  if (!rows.length) throw Object.assign(new Error("History project wallet tidak ditemukan"), { statusCode: 404 });
  return rows;
}

export async function createHistoryProjectWallet(input: CreateHistoryProjectWalletInput, buktiBayarPath?: string) {
  // Validasi project wallet ada
  const [wallet] = await db
    .select()
    .from(ProjectWalletTable)
    .where(eq(ProjectWalletTable.id, input.id_project_wallet))
    .limit(1);

  if (!wallet) throw Object.assign(new Error("Project wallet tidak ditemukan"), { statusCode: 404 });

  await db.insert(HistoryProjectWalletTable).values({
    id_project_wallet: input.id_project_wallet,
    nominal: BigInt(input.nominal),
    dana_tersisa: BigInt(input.dana_tersisa),
    deskripsi: input.deskripsi,
    bukti_transfer: buktiBayarPath ?? null,
  });

  return { message: "History project wallet berhasil dibuat" };
}
