import { z } from "zod";

// CRIT-011: field `role` DIHAPUS — tidak bisa di-set dari register
export const RegisterSchema = z.object({
  nama: z.string().min(3).max(255),
  no_hp: z.string().min(10).max(15).regex(/^\d+$/, "Nomor HP hanya angka"),
  password: z.string().min(8, "Password minimal 8 karakter"),
  tempat_lahir: z.string().min(2).max(255),
  tanggal_lahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format: YYYY-MM-DD"),
  provinsi: z.string().min(2),
  kota: z.string().min(2),
  kecamatan: z.string().min(2),
  alamat: z.string().min(5),
  nik: z.string().length(16, "NIK harus 16 digit").regex(/^\d+$/),
});

export const VerifyOtpSchema = z.object({
  user_id: z.string().uuid(),
  otp: z.string().length(6, "OTP harus 6 digit").regex(/^\d+$/),
});

export const ResendOtpSchema = z.object({
  user_id: z.string().uuid(),
});

export const LoginSchema = z.object({
  no_hp: z.string().min(1),
  password: z.string().min(1),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
