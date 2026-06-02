import { z } from "zod";

export const createTopupSchema = z.object({
  id_user: z.string().uuid("id_user harus UUID"),
  id_wallet: z.string().uuid("id_wallet harus UUID"),
  nama: z.string().min(2),
  nominal: z
    .number({ required_error: "Nominal wajib diisi" })
    .int("Nominal harus bilangan bulat")
    .min(10_000, "Minimal topup Rp 10.000"),
  jenis: z
    .enum(["TOPUP SALDO", "UPGRADE USER"])
    .optional()
    .default("TOPUP SALDO"),
  keterangan: z.string().optional(),
  idempotency_key: z.string().max(128).optional(),
});

export const confirmTopupSchema = z.object({
  keterangan: z.string().optional(),
});

export const withdrawSchema = z.object({
  id_user: z.string().uuid("id_user harus UUID"),
  id_wallet: z.string().uuid("id_wallet harus UUID"),
  nama: z.string().min(2),
  nominal: z
    .number()
    .int()
    .min(50_000, "Minimal penarikan Rp 50.000"),
  nama_bank: z.string().min(2, "Nama bank wajib diisi"),
  no_rekening: z.string().min(5, "Nomor rekening wajib diisi"),
  nama_pemilik_rekening: z.string().min(2, "Nama pemilik rekening wajib diisi"),
  bank_code: z.string().optional(), // wajib untuk interbank, opsional intrabank
  keterangan: z.string().optional(),
  idempotency_key: z.string().max(128).optional(),
});

export const confirmWithdrawSchema = z.object({
  bukti_transfer: z.string().optional(), // path file jika upload manual
  keterangan: z.string().optional(),
});

export const debitSchema = z.object({
  id_user: z.string().uuid(),
  id_wallet: z.string().uuid(),
  nama: z.string().min(1),
  nominal: z.number().int().min(1, "Nominal minimal 1"),
  keterangan: z.string().optional(),
  idempotency_key: z.string().max(128).optional(),
});

export const refundSchema = z.object({
  id_user: z.string().uuid(),
  id_wallet: z.string().uuid(),
  nama: z.string().min(1),
  nominal: z.number().int().min(1),
  keterangan: z.string().optional(),
  idempotency_key: z.string().max(128).optional(),
  ref_topup_id: z.string().uuid("ref_topup_id harus UUID dari transaksi debit asli").optional(),
});

export const topupListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().optional(),
  status: z
    .enum(["MENUNGGU KONFIRMASI", "DIPROSES", "SUKSES", "GAGAL", "DIBATALKAN"])
    .optional(),
  jenis: z
    .enum(["TOPUP SALDO", "WITHDRAW", "DEBIT", "REFUND", "UPGRADE USER"])
    .optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

export type CreateTopupDto = z.infer<typeof createTopupSchema>;
export type ConfirmTopupDto = z.infer<typeof confirmTopupSchema>;
export type WithdrawDto = z.infer<typeof withdrawSchema>;
export type ConfirmWithdrawDto = z.infer<typeof confirmWithdrawSchema>;
export type DebitDto = z.infer<typeof debitSchema>;
export type RefundDto = z.infer<typeof refundSchema>;
export type TopupListQuery = z.infer<typeof topupListQuerySchema>;
