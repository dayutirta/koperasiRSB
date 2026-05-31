import { z } from "zod";

const BigIntNominal = z.number({ coerce: true }).int().min(1_000_000, "Minimal Rp 1.000.000");
const Persentase = z.number({ coerce: true }).int().min(1).max(100);

export const CreateProjectSchema = z.object({
  id_kategori: z.string().uuid(),
  judul: z.string().min(5).max(255),
  deskripsi: z.string().min(20),
  nominal: BigIntNominal,
  asset_jaminan: z.string().min(3),
  nilai_jaminan: BigIntNominal,
  lokasi_usaha: z.string().min(3),
  detail_lokasi: z.string().min(10),
  pendapatan_perbulan: BigIntNominal,
  pengeluaran_perbulan: BigIntNominal,
  // Bagian dividen — dikirim ke DividenDistributor contract
  bagian_pelaksana: Persentase,
  bagian_pemilik: Persentase,
  bagian_koperasi: Persentase,
  bagian_pendana: Persentase,
}).refine(
  (d) => d.bagian_pelaksana + d.bagian_pemilik + d.bagian_koperasi + d.bagian_pendana === 100,
  { message: "Total bagian dividen harus 100%" }
);

export const UpdateProjectSchema = z.object({
  id: z.string().uuid(),
  id_kategori: z.string().uuid().optional(),
  judul: z.string().min(5).max(255).optional(),
  deskripsi: z.string().min(20).optional(),
  nominal: BigIntNominal.optional(),
  asset_jaminan: z.string().min(3).optional(),
  nilai_jaminan: BigIntNominal.optional(),
  lokasi_usaha: z.string().min(3).optional(),
  detail_lokasi: z.string().min(10).optional(),
  pendapatan_perbulan: BigIntNominal.optional(),
  pengeluaran_perbulan: BigIntNominal.optional(),
  bagian_pelaksana: Persentase.optional(),
  bagian_pemilik: Persentase.optional(),
  bagian_koperasi: Persentase.optional(),
  bagian_pendana: Persentase.optional(),
});

export const ApproveProjectSchema = z.object({
  nominal_disetujui: BigIntNominal,
  harga_per_unit: BigIntNominal,
  jumlah_koin: z.number({ coerce: true }).int().min(1),
  minimal_pembelian: z.number({ coerce: true }).int().min(1),
  maksimal_pembelian: z.number({ coerce: true }).int().min(1),
  limit_siklus: z.number({ coerce: true }).int().min(1).optional(),
});

export const ReviewProjectSchema = z.object({
  action: z.enum(["accept", "reject", "revise"]),
  keterangan: z.string().min(5).optional(),
});

export const PublishProjectSchema = z.object({
  mulai_penggalangan_dana: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  selesai_penggalangan_dana: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;
export type ApproveProjectInput = z.infer<typeof ApproveProjectSchema>;
export type ReviewProjectInput = z.infer<typeof ReviewProjectSchema>;
export type PublishProjectInput = z.infer<typeof PublishProjectSchema>;
