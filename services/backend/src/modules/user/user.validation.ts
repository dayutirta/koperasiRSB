import { z } from "zod";

export const UpdateProfileSchema = z.object({
  nama: z.string().min(3).max(255).optional(),
  tempat_lahir: z.string().min(2).max(255).optional(),
  tanggal_lahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format: YYYY-MM-DD").optional(),
  provinsi: z.string().min(2).optional(),
  kota: z.string().min(2).optional(),
  kecamatan: z.string().min(2).optional(),
  alamat: z.string().min(5).optional(),
});

export const UpdateUserStatusSchema = z.object({
  status: z.enum(["AKTIF", "TIDAK AKTIF", "DITOLAK", "MENUNGGU KONFIRMASI"]),
});

// CRIT-011: ADMIN tidak bisa di-set via API ini
export const UpdateUserRoleSchema = z.object({
  role: z.enum(["BASIC", "PLATINUM"]),
});

export const ChangePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8, "Password baru minimal 8 karakter"),
});

export const RejectUserSchema = z.object({
  message: z.string().min(5, "Alasan penolakan wajib diisi"),
});

export const UpgradePlatinumSchema = z.object({
  nama_bank: z.string().min(2),
  no_rekening: z.string().min(5).max(30),
  nama_pemilik_rekening: z.string().min(2),
  nominal: z.number({ coerce: true }).int().min(0).optional(),
});

export const AccUpgradeSchema = z.object({
  topup_id: z.string().uuid(),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type UpdateUserStatusInput = z.infer<typeof UpdateUserStatusSchema>;
export type UpdateUserRoleInput = z.infer<typeof UpdateUserRoleSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
