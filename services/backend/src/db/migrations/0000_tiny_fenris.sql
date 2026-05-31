DO $$ BEGIN
 CREATE TYPE "public"."jenis_laporan" AS ENUM('UNTUNG', 'RUGI');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."jenis_topup" AS ENUM('SIMPANAN WAJIB', 'SIMPANAN POKOK', 'PELAKSANA', 'PEMILIK');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."report_progress" AS ENUM('1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."status_history" AS ENUM('SUCCESS', 'FAILED', 'PENDING');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."status_pembayaran" AS ENUM('SUKSES', 'GAGAL', 'MENUNGGU KONFIRMASI');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."status_project" AS ENUM('DRAFT', 'PROSES VERIFIKASI', 'REVISI', 'APPROVAL', 'TTD KONTRAK', 'PENDANAAN DIBUKA', 'BERJALAN', 'DIBATALKAN', 'DITOLAK', 'SELESAI');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."user_role" AS ENUM('ADMIN', 'BASIC', 'PLATINUM');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."user_status" AS ENUM('AKTIF', 'TIDAK AKTIF', 'DITOLAK', 'MENUNGGU KONFIRMASI', 'OTP TERKIRIM');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_user" uuid,
	"action" varchar(100) NOT NULL,
	"entity" varchar(100),
	"entity_id" varchar,
	"detail" text,
	"ip_address" varchar(45),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "chart_project" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_projek" uuid NOT NULL,
	"nominal" bigint NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "history_project" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_projek" uuid NOT NULL,
	"history" text NOT NULL,
	"keterangan" text,
	"status_history" "status_history" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "history_project_wallet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_project_wallet" uuid NOT NULL,
	"nominal" bigint NOT NULL,
	"dana_tersisa" bigint NOT NULL,
	"deskripsi" text NOT NULL,
	"bukti_transfer" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "otp" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_user" uuid NOT NULL,
	"otp" varchar(10) NOT NULL,
	"expires_at" timestamp NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project_category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kategori" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project_mutation_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_projek" uuid NOT NULL,
	"judul" varchar(255) NOT NULL,
	"pemasukan" bigint,
	"pengeluaran" bigint,
	"laporan" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_projek" uuid NOT NULL,
	"judul" varchar(255) NOT NULL,
	"jenis_laporan" "jenis_laporan" NOT NULL,
	"modal" bigint NOT NULL,
	"nominal" bigint NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_user" uuid NOT NULL,
	"id_kategori" uuid NOT NULL,
	"judul" varchar(255) NOT NULL,
	"deskripsi" text NOT NULL,
	"nominal" bigint NOT NULL,
	"asset_jaminan" varchar NOT NULL,
	"nilai_jaminan" bigint NOT NULL,
	"lokasi_usaha" varchar NOT NULL,
	"detail_lokasi" text NOT NULL,
	"brosur_produk" text,
	"pendapatan_perbulan" bigint NOT NULL,
	"pengeluaran_perbulan" bigint NOT NULL,
	"report_progress" "report_progress",
	"dokumen_proyeksi" text NOT NULL,
	"status_project" "status_project" NOT NULL,
	"siklus_aktif" bigint DEFAULT 0,
	"limit_siklus" bigint,
	"nominal_disetujui" bigint,
	"harga_per_unit" bigint,
	"jumlah_koin" bigint,
	"minimal_pembelian" bigint,
	"maksimal_pembelian" bigint,
	"mulai_penggalangan_dana" date,
	"selesai_penggalangan_dana" date,
	"dokumen_prospektus" text,
	"token_contract_address" varchar(42),
	"blockchain_project_id" varchar(66),
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project_wallet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_projek" uuid NOT NULL,
	"dana_terkumpul" bigint DEFAULT 0 NOT NULL,
	"saldo" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "project_wallet_id_projek_unique" UNIQUE("id_projek")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "signature_admin" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_user" uuid NOT NULL,
	"signature" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "support_document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_projek" uuid NOT NULL,
	"dokumen" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "token_holding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_user" uuid NOT NULL,
	"id_projek" uuid NOT NULL,
	"jumlah_token" bigint DEFAULT 0 NOT NULL,
	"wallet_address" varchar(42),
	"tx_hash" varchar(66),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "topup" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_user" uuid NOT NULL,
	"nama" varchar NOT NULL,
	"nama_bank" varchar,
	"no_rekening" varchar,
	"nama_pemilik_rekening" varchar,
	"bukti_pembayaran" text,
	"nominal" bigint NOT NULL,
	"jenis_topup" "jenis_topup" NOT NULL,
	"status_pembayaran" "status_pembayaran" DEFAULT 'MENUNGGU KONFIRMASI',
	"idempotency_key" varchar(128),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "topup_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nama" varchar(255) NOT NULL,
	"no_hp" varchar NOT NULL,
	"user_role" "user_role" DEFAULT 'BASIC' NOT NULL,
	"user_status" "user_status" DEFAULT 'TIDAK AKTIF' NOT NULL,
	"password" varchar NOT NULL,
	"tempat_lahir" varchar NOT NULL,
	"tanggal_lahir" date NOT NULL,
	"provinsi" varchar NOT NULL,
	"kota" varchar NOT NULL,
	"kecamatan" varchar NOT NULL,
	"alamat" varchar NOT NULL,
	"nik" varchar NOT NULL,
	"foto_profile" text,
	"foto_diri" text NOT NULL,
	"foto_ktp" text NOT NULL,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "user_no_hp_unique" UNIQUE("no_hp")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_id_user_user_id_fk" FOREIGN KEY ("id_user") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "chart_project" ADD CONSTRAINT "chart_project_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "history_project" ADD CONSTRAINT "history_project_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "history_project_wallet" ADD CONSTRAINT "history_project_wallet_id_project_wallet_project_wallet_id_fk" FOREIGN KEY ("id_project_wallet") REFERENCES "public"."project_wallet"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "otp" ADD CONSTRAINT "otp_id_user_user_id_fk" FOREIGN KEY ("id_user") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "project_mutation_report" ADD CONSTRAINT "project_mutation_report_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "project_report" ADD CONSTRAINT "project_report_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "project" ADD CONSTRAINT "project_id_user_user_id_fk" FOREIGN KEY ("id_user") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "project" ADD CONSTRAINT "project_id_kategori_project_category_id_fk" FOREIGN KEY ("id_kategori") REFERENCES "public"."project_category"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "project_wallet" ADD CONSTRAINT "project_wallet_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "signature_admin" ADD CONSTRAINT "signature_admin_id_user_user_id_fk" FOREIGN KEY ("id_user") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "support_document" ADD CONSTRAINT "support_document_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "token_holding" ADD CONSTRAINT "token_holding_id_user_user_id_fk" FOREIGN KEY ("id_user") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "token_holding" ADD CONSTRAINT "token_holding_id_projek_project_id_fk" FOREIGN KEY ("id_projek") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "topup" ADD CONSTRAINT "topup_id_user_user_id_fk" FOREIGN KEY ("id_user") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_id_user_idx" ON "audit_log" USING btree ("id_user");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_log_created_at_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "history_project_id_projek_idx" ON "history_project" USING btree ("id_projek");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_id_user_idx" ON "project" USING btree ("id_user");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_id_kategori_idx" ON "project" USING btree ("id_kategori");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_status_idx" ON "project" USING btree ("status_project");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_wallet_id_projek_idx" ON "project_wallet" USING btree ("id_projek");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "token_holding_id_user_idx" ON "token_holding" USING btree ("id_user");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "token_holding_id_projek_idx" ON "token_holding" USING btree ("id_projek");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "token_holding_user_projek_idx" ON "token_holding" USING btree ("id_user","id_projek");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "topup_id_user_idx" ON "topup" USING btree ("id_user");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "topup_status_idx" ON "topup" USING btree ("status_pembayaran");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_no_hp_idx" ON "user" USING btree ("no_hp");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_role_idx" ON "user" USING btree ("user_role");