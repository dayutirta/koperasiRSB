import { z } from "zod";

export const createWalletSchema = z.object({
  id_user: z.string().uuid("id_user harus berformat UUID"),
  nama: z.string().min(2, "Nama minimal 2 karakter"),
  account_no: z.string().optional(),
});

export const updateWalletSchema = z.object({
  saldo: z
    .number({ required_error: "Saldo wajib diisi" })
    .int("Saldo harus berupa bilangan bulat")
    .min(0, "Saldo tidak boleh negatif")
    .optional(),
  status: z.enum(["AKTIF", "NONAKTIF", "DIBLOKIR"]).optional(),
  account_no: z.string().optional(),
  nama: z.string().min(2).optional(),
});

export type CreateWalletDto = z.infer<typeof createWalletSchema>;
export type UpdateWalletDto = z.infer<typeof updateWalletSchema>;
