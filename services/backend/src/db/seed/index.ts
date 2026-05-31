import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import bcrypt from "bcryptjs";
import * as schema from "../schema.js";
import { env } from "../../config/env.js";

const connection = postgres(env.DATABASE_URL, { max: 1 });
const db = drizzle(connection, { schema });

async function main() {
  console.log("\n🌱 Seeding database Koperasi RSB...\n");

  // ── 1. CLEAR semua tabel (urutan FK-safe) ────────────────────────────────
  console.log("[1/6] Clearing tables...");
  await db.delete(schema.AuditLogTable);
  await db.delete(schema.TokenHoldingTable);
  await db.delete(schema.HistoryProjectWalletTable);
  await db.delete(schema.ProjectWalletTable);
  await db.delete(schema.ChartProjectTable);
  await db.delete(schema.TopupTable);
  await db.delete(schema.SignatureAdminTable);
  await db.delete(schema.ProjectMutationReportTable);
  await db.delete(schema.ProjectReportTable);
  await db.delete(schema.HistoryProjectTable);
  await db.delete(schema.SupportDocumentTable);
  await db.delete(schema.ProjectTable);
  await db.delete(schema.ProjectCategoryTable);
  await db.delete(schema.OtpTable);
  await db.delete(schema.UserTable);
  console.log("   ✅ Tables cleared\n");

  // ── 2. USERS ─────────────────────────────────────────────────────────────
  console.log("[2/6] Seeding users...");

  const hashedPassword = await bcrypt.hash("password123", 12);

  const [admin] = await db.insert(schema.UserTable).values({
    nama: "Admin Koperasi RSB",
    no_hp: "081111111111",
    role: "ADMIN",
    status: "AKTIF",
    password: hashedPassword,
    tempat_lahir: "Jakarta",
    tanggal_lahir: "1985-01-01",
    provinsi: "DKI Jakarta",
    kota: "Jakarta Selatan",
    kecamatan: "Kebayoran Baru",
    alamat: "Jl. Sudirman No. 1, Jakarta",
    nik: "3171000000000001",
    foto_diri: "/uploads/foto_diri/default.jpg",
    foto_ktp: "/uploads/foto_ktp/default.jpg",
  }).returning();

  const [platinum1] = await db.insert(schema.UserTable).values({
    nama: "Budi Santoso",
    no_hp: "082222222222",
    role: "PLATINUM",
    status: "AKTIF",
    password: hashedPassword,
    tempat_lahir: "Bandung",
    tanggal_lahir: "1990-05-15",
    provinsi: "Jawa Barat",
    kota: "Bandung",
    kecamatan: "Coblong",
    alamat: "Jl. Dago No. 10, Bandung",
    nik: "3273000000000001",
    foto_diri: "/uploads/foto_diri/default.jpg",
    foto_ktp: "/uploads/foto_ktp/default.jpg",
  }).returning();

  const [platinum2] = await db.insert(schema.UserTable).values({
    nama: "Siti Rahma",
    no_hp: "083333333333",
    role: "PLATINUM",
    status: "AKTIF",
    password: hashedPassword,
    tempat_lahir: "Surabaya",
    tanggal_lahir: "1988-08-20",
    provinsi: "Jawa Timur",
    kota: "Surabaya",
    kecamatan: "Wonokromo",
    alamat: "Jl. Ahmad Yani No. 5, Surabaya",
    nik: "3578000000000001",
    foto_diri: "/uploads/foto_diri/default.jpg",
    foto_ktp: "/uploads/foto_ktp/default.jpg",
  }).returning();

  const [basic1] = await db.insert(schema.UserTable).values({
    nama: "Andi Wijaya",
    no_hp: "084444444444",
    role: "BASIC",
    status: "AKTIF",
    password: hashedPassword,
    tempat_lahir: "Yogyakarta",
    tanggal_lahir: "1995-03-10",
    provinsi: "DI Yogyakarta",
    kota: "Yogyakarta",
    kecamatan: "Gondokusuman",
    alamat: "Jl. Malioboro No. 100",
    nik: "3471000000000001",
    foto_diri: "/uploads/foto_diri/default.jpg",
    foto_ktp: "/uploads/foto_ktp/default.jpg",
  }).returning();

  await db.insert(schema.UserTable).values({
    nama: "Dewi Kusuma",
    no_hp: "085555555555",
    role: "BASIC",
    status: "MENUNGGU KONFIRMASI",
    password: hashedPassword,
    tempat_lahir: "Semarang",
    tanggal_lahir: "1992-11-25",
    provinsi: "Jawa Tengah",
    kota: "Semarang",
    kecamatan: "Semarang Tengah",
    alamat: "Jl. Pemuda No. 50",
    nik: "3374000000000001",
    foto_diri: "/uploads/foto_diri/default.jpg",
    foto_ktp: "/uploads/foto_ktp/default.jpg",
  });

  console.log("   ✅ 5 users seeded\n");

  // ── 3. PROJECT CATEGORIES ─────────────────────────────────────────────────
  console.log("[3/6] Seeding project categories...");

  const categories = await db.insert(schema.ProjectCategoryTable).values([
    { kategori: "Pertanian & Perkebunan" },
    { kategori: "Peternakan" },
    { kategori: "Perikanan & Kelautan" },
    { kategori: "Perdagangan" },
    { kategori: "Kuliner & Makanan" },
    { kategori: "Teknologi" },
    { kategori: "Properti" },
    { kategori: "Jasa & Layanan" },
  ]).returning();

  console.log(`   ✅ ${categories.length} categories seeded\n`);

  // ── 4. PROJECTS ───────────────────────────────────────────────────────────
  console.log("[4/6] Seeding projects...");

  const [proj1] = await db.insert(schema.ProjectTable).values({
    id_user: platinum1.id,
    id_kategori: categories[1].id,
    judul: "Budidaya Ayam Broiler Skala Modern",
    deskripsi: "Usaha budidaya ayam broiler dengan kapasitas 10.000 ekor per siklus menggunakan kandang modern closed house. Berlokasi di Bogor dengan akses pasar yang baik ke Jabodetabek.",
    nominal: 100_000_000n,
    asset_jaminan: "Tanah SHM 1000m2 + Bangunan Kandang",
    nilai_jaminan: 500_000_000n,
    lokasi_usaha: "Bogor, Jawa Barat",
    detail_lokasi: "Jl. Raya Ciawi KM 5, Bogor",
    pendapatan_perbulan: 35_000_000n,
    pengeluaran_perbulan: 20_000_000n,
    dokumen_proyeksi: "/statis/formatan-dokumen-proyeksi.docx",
    status: "PENDANAAN DIBUKA",
    siklus_aktif: 0n,
    limit_siklus: 12n,
    nominal_disetujui: 100_000_000n,
    harga_per_unit: 100_000n,
    jumlah_koin: 1000n,
    minimal_pembelian: 1n,
    maksimal_pembelian: 100n,
    mulai_penggalangan_dana: "2024-01-01",
    selesai_penggalangan_dana: "2024-06-30",
    report_progress: "1",
    blockchain_project_id: "0xabc123",
  }).returning();

  const [projWallet1] = await db.insert(schema.ProjectWalletTable).values({
    id_projek: proj1.id,
    dana_terkumpul: 25_000_000n,
    saldo: 25_000_000n,
  }).returning();

  await db.insert(schema.HistoryProjectTable).values([
    { id_projek: proj1.id, history: "Proposal Project Terkirim", keterangan: "Proposal telah diterima", status: "SUCCESS" },
    { id_projek: proj1.id, history: "Peninjauan Proposal", keterangan: "Proposal memenuhi syarat", status: "SUCCESS" },
    { id_projek: proj1.id, history: "Proses Approval dari Komitee Koperasi", keterangan: "Disetujui komitee", status: "SUCCESS" },
    { id_projek: proj1.id, history: "Kontrak Perjanjian", keterangan: "Kontrak sudah ditandatangani", status: "SUCCESS" },
    { id_projek: proj1.id, history: "Proses Penggalangan Penyertaan Modal", keterangan: "Pendanaan sedang berlangsung", status: "PENDING" },
  ]);

  const [proj2] = await db.insert(schema.ProjectTable).values({
    id_user: platinum2.id,
    id_kategori: categories[4].id,
    judul: "Produksi Rendang Kemasan Premium",
    deskripsi: "Usaha produksi rendang Padang kemasan premium untuk pasar ekspor dan lokal. Kapasitas produksi 500kg/bulan dengan dapur berstandar BPOM.",
    nominal: 75_000_000n,
    asset_jaminan: "Mesin Produksi + Inventori",
    nilai_jaminan: 150_000_000n,
    lokasi_usaha: "Padang, Sumatera Barat",
    detail_lokasi: "Jl. Khatib Sulaiman No. 20, Padang",
    pendapatan_perbulan: 25_000_000n,
    pengeluaran_perbulan: 12_000_000n,
    dokumen_proyeksi: "/statis/formatan-dokumen-proyeksi.docx",
    status: "BERJALAN",
    siklus_aktif: 3n,
    limit_siklus: 12n,
    nominal_disetujui: 75_000_000n,
    harga_per_unit: 75_000n,
    jumlah_koin: 1000n,
    minimal_pembelian: 1n,
    maksimal_pembelian: 100n,
    mulai_penggalangan_dana: "2023-07-01",
    selesai_penggalangan_dana: "2023-12-31",
    report_progress: "3",
    blockchain_project_id: "0xdef456",
  }).returning();

  const [projWallet2] = await db.insert(schema.ProjectWalletTable).values({
    id_projek: proj2.id,
    dana_terkumpul: 75_000_000n,
    saldo: 45_000_000n,
  }).returning();

  await db.insert(schema.HistoryProjectTable).values([
    { id_projek: proj2.id, history: "Proposal Project Terkirim", keterangan: "Proposal diterima", status: "SUCCESS" },
    { id_projek: proj2.id, history: "Proses Penggalangan Penyertaan Modal", keterangan: "Pendanaan berhasil 100%", status: "SUCCESS" },
    { id_projek: proj2.id, history: "Proses Penggalangan Penyertaan Modal", keterangan: "Project mulai berjalan siklus 1", status: "SUCCESS" },
  ]);

  await db.insert(schema.ProjectTable).values({
    id_user: platinum1.id,
    id_kategori: categories[0].id,
    judul: "Kebun Hidroponik Sayuran Organik",
    deskripsi: "Usaha budidaya sayuran organik sistem hidroponik NFT dengan luas 2000m2. Target pasar supermarket premium dan restoran bintang lima.",
    nominal: 50_000_000n,
    asset_jaminan: "Lahan + Greenhouse",
    nilai_jaminan: 200_000_000n,
    lokasi_usaha: "Lembang, Jawa Barat",
    detail_lokasi: "Jl. Maribaya No. 15, Lembang",
    pendapatan_perbulan: 18_000_000n,
    pengeluaran_perbulan: 8_000_000n,
    dokumen_proyeksi: "/statis/formatan-dokumen-proyeksi.docx",
    status: "PROSES VERIFIKASI",
    report_progress: "1",
  });

  console.log("   ✅ 3 projects seeded\n");

  // ── 5. LAPORAN & MUTASI ───────────────────────────────────────────────────
  console.log("[5/6] Seeding reports & mutations...");

  for (let i = 1; i <= 3; i++) {
    await db.insert(schema.ProjectReportTable).values({
      id_projek: proj2.id,
      judul: `Laporan Keuangan Siklus ${i}`,
      jenis_laporan: "UNTUNG",
      modal: 75_000_000n,
      nominal: BigInt(75_000_000 + (i * 5_000_000)),
    });

    await db.insert(schema.ProjectMutationReportTable).values({
      id_projek: proj2.id,
      judul: `Mutasi Bulan ${i}`,
      pemasukan: 25_000_000n,
      pengeluaran: 12_000_000n,
      laporan: `Produksi bulan ${i} berjalan lancar. Penjualan ke 15 restoran.`,
    });

    await db.insert(schema.ChartProjectTable).values({
      id_projek: proj2.id,
      nominal: 13_000_000n,
    });
  }

  await db.insert(schema.HistoryProjectWalletTable).values({
    id_project_wallet: projWallet2.id,
    nominal: 30_000_000n,
    dana_tersisa: 45_000_000n,
    deskripsi: "Pencairan dana operasional bulan 1-3",
  });

  console.log("   ✅ Reports, mutations, charts seeded\n");

  // ── 6. TOPUP SIMPANAN ─────────────────────────────────────────────────────
  console.log("[6/6] Seeding topup simpanan...");

  await db.insert(schema.TopupTable).values([
    {
      id_user: platinum1.id,
      nama: platinum1.nama,
      nominal: 480_000n,
      jenis: "SIMPANAN WAJIB",
      status: "SUKSES",
      idempotency_key: crypto.randomUUID(),
    },
    {
      id_user: platinum1.id,
      nama: platinum1.nama,
      nominal: 50_000n,
      jenis: "SIMPANAN POKOK",
      status: "SUKSES",
      idempotency_key: crypto.randomUUID(),
    },
    {
      id_user: platinum2.id,
      nama: platinum2.nama,
      nominal: 480_000n,
      jenis: "SIMPANAN WAJIB",
      status: "SUKSES",
      idempotency_key: crypto.randomUUID(),
    },
    {
      id_user: basic1.id,
      nama: basic1.nama,
      nominal: 120_000n,
      jenis: "SIMPANAN WAJIB",
      status: "MENUNGGU KONFIRMASI",
      idempotency_key: crypto.randomUUID(),
    },
  ]);

  console.log("   ✅ Topup simpanan seeded\n");

  // ── SUMMARY ───────────────────────────────────────────────────────────────
  console.log("======================================");
  console.log("✅ SEEDING SELESAI!");
  console.log("======================================");
  console.log("\n📋 Akun untuk testing:");
  console.log("┌──────────────────────────────────────────────────────┐");
  console.log("│  Role     │ No HP         │ Password                │");
  console.log("├──────────────────────────────────────────────────────┤");
  console.log("│  ADMIN    │ 081111111111  │ password123             │");
  console.log("│  PLATINUM │ 082222222222  │ password123 (Budi)      │");
  console.log("│  PLATINUM │ 083333333333  │ password123 (Siti)      │");
  console.log("│  BASIC    │ 084444444444  │ password123 (Andi)      │");
  console.log("│  PENDING  │ 085555555555  │ password123 (Dewi)      │");
  console.log("└──────────────────────────────────────────────────────┘");
  console.log(`\n📦 Projects:`);
  console.log(`   - ${proj1.id} → PENDANAAN DIBUKA`);
  console.log(`   - ${proj2.id} → BERJALAN`);
  console.log(`\n`);
}

main()
  .catch((e) => {
    console.error("❌ Seeding gagal:", e);
    process.exit(1);
  })
  .finally(async () => {
    await connection.end();
  });