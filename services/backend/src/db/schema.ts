import { relations, sql } from "drizzle-orm";
import {
  pgTable,
  varchar,
  uuid,
  bigint,
  pgEnum,
  timestamp,
  text,
  date,
  boolean,
  index,
} from "drizzle-orm/pg-core";

// ── Enums ────────────────────────────────────────────────────────────────────

export const UserRole = pgEnum("user_role", ["ADMIN", "BASIC", "PLATINUM"]);

export const UserStatus = pgEnum("user_status", [
  "AKTIF",
  "TIDAK AKTIF",
  "DITOLAK",
  "MENUNGGU KONFIRMASI",
  "OTP TERKIRIM",
]);

export const ReportProgress = pgEnum("report_progress", [
  "1","2","3","4","5","6","7","8","9","10","11","12",
]);

export const StatusProject = pgEnum("status_project", [
  "DRAFT",
  "PROSES VERIFIKASI",
  "REVISI",
  "APPROVAL",
  "TTD KONTRAK",
  "PENDANAAN DIBUKA",
  "BERJALAN",
  "DIBATALKAN",
  "DITOLAK",
  "SELESAI",
]);

export const StatusHistoryProject = pgEnum("status_history", [
  "SUCCESS",
  "FAILED",
  "PENDING",
]);

// Opsi B: hanya iuran koperasi + bagian profit
// Topup saldo/penarikan/upgrade → Wallet Service, bukan di sini
export const JenisTopup = pgEnum("jenis_topup", [
  "SIMPANAN WAJIB",
  "SIMPANAN POKOK",
  "PELAKSANA",
  "PEMILIK",
]);

export const JenisLaporan = pgEnum("jenis_laporan", ["UNTUNG", "RUGI"]);

export const StatusPembayaran = pgEnum("status_pembayaran", [
  "SUKSES",
  "GAGAL",
  "MENUNGGU KONFIRMASI",
]);

// ── Tables ───────────────────────────────────────────────────────────────────

export const UserTable = pgTable(
  "user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nama: varchar("nama", { length: 255 }).notNull(),
    no_hp: varchar("no_hp").notNull().unique(),
    role: UserRole("user_role").default("BASIC").notNull(),
    status: UserStatus("user_status").default("TIDAK AKTIF").notNull(),
    password: varchar("password").notNull(),
    tempat_lahir: varchar("tempat_lahir").notNull(),
    tanggal_lahir: date("tanggal_lahir").notNull(),
    provinsi: varchar("provinsi").notNull(),
    kota: varchar("kota").notNull(),
    kecamatan: varchar("kecamatan").notNull(),
    alamat: varchar("alamat").notNull(),
    nik: varchar("nik").notNull(),
    foto_profile: text("foto_profile"),
    foto_diri: text("foto_diri").notNull(),
    foto_ktp: text("foto_ktp").notNull(),
    deleted_at: timestamp("deleted_at"),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    noHpIdx: index("user_no_hp_idx").on(t.no_hp),
    roleIdx: index("user_role_idx").on(t.role),
  })
);

export const OtpTable = pgTable("otp", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_user: uuid("id_user")
    .notNull()
    .references(() => UserTable.id, { onDelete: "cascade" }),
  otp: varchar("otp", { length: 10 }).notNull(),
  expires_at: timestamp("expires_at").notNull(),
  used: boolean("used").default(false).notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
});

export const ProjectCategoryTable = pgTable("project_category", {
  id: uuid("id").primaryKey().defaultRandom(),
  kategori: varchar("kategori", { length: 255 }).notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  updated_at: timestamp("updated_at"),
});

export const ProjectTable = pgTable(
  "project",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_user: uuid("id_user")
      .notNull()
      .references(() => UserTable.id),
    id_kategori: uuid("id_kategori")
      .notNull()
      .references(() => ProjectCategoryTable.id),
    judul: varchar("judul", { length: 255 }).notNull(),
    deskripsi: text("deskripsi").notNull(),
    nominal: bigint("nominal", { mode: "bigint" }).notNull(),
    asset_jaminan: varchar("asset_jaminan").notNull(),
    nilai_jaminan: bigint("nilai_jaminan", { mode: "bigint" }).notNull(),
    lokasi_usaha: varchar("lokasi_usaha").notNull(),
    detail_lokasi: text("detail_lokasi").notNull(),
    brosur_produk: text("brosur_produk"),
    pendapatan_perbulan: bigint("pendapatan_perbulan", { mode: "bigint" }).notNull(),
    pengeluaran_perbulan: bigint("pengeluaran_perbulan", { mode: "bigint" }).notNull(),
    report_progress: ReportProgress("report_progress"),
    dokumen_proyeksi: text("dokumen_proyeksi").notNull(),
    status: StatusProject("status_project").notNull(),
    siklus_aktif: bigint("siklus_aktif", { mode: "bigint" }).default(sql`0`),
    limit_siklus: bigint("limit_siklus", { mode: "bigint" }),
    nominal_disetujui: bigint("nominal_disetujui", { mode: "bigint" }),
    harga_per_unit: bigint("harga_per_unit", { mode: "bigint" }),
    jumlah_koin: bigint("jumlah_koin", { mode: "bigint" }),
    minimal_pembelian: bigint("minimal_pembelian", { mode: "bigint" }),
    maksimal_pembelian: bigint("maksimal_pembelian", { mode: "bigint" }),
    mulai_penggalangan_dana: date("mulai_penggalangan_dana"),
    selesai_penggalangan_dana: date("selesai_penggalangan_dana"),
    dokumen_prospektus: text("dokumen_prospektus"),
    token_contract_address: varchar("token_contract_address", { length: 42 }),
    blockchain_project_id: varchar("blockchain_project_id", { length: 66 }),
    deleted_at: timestamp("deleted_at"),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    idUserIdx: index("project_id_user_idx").on(t.id_user),
    idKategoriIdx: index("project_id_kategori_idx").on(t.id_kategori),
    statusIdx: index("project_status_idx").on(t.status),
  })
);

export const SupportDocumentTable = pgTable("support_document", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_projek: uuid("id_projek")
    .notNull()
    .references(() => ProjectTable.id),
  dokumen: text("dokumen").notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  updated_at: timestamp("updated_at"),
});

export const ProjectReportTable = pgTable("project_report", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_projek: uuid("id_projek")
    .notNull()
    .references(() => ProjectTable.id),
  judul: varchar("judul", { length: 255 }).notNull(),
  jenis_laporan: JenisLaporan("jenis_laporan").notNull(),
  modal: bigint("modal", { mode: "bigint" }).notNull(),
  nominal: bigint("nominal", { mode: "bigint" }).notNull(),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at"),
});

export const ProjectMutationReportTable = pgTable("project_mutation_report", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_projek: uuid("id_projek")
    .notNull()
    .references(() => ProjectTable.id),
  judul: varchar("judul", { length: 255 }).notNull(),
  pemasukan: bigint("pemasukan", { mode: "bigint" }),
  pengeluaran: bigint("pengeluaran", { mode: "bigint" }),
  laporan: text("laporan").notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  updated_at: timestamp("updated_at"),
});

export const HistoryProjectTable = pgTable(
  "history_project",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_projek: uuid("id_projek")
      .notNull()
      .references(() => ProjectTable.id),
    history: text("history").notNull(),
    keterangan: text("keterangan"),
    status: StatusHistoryProject("status_history").notNull(),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    idProjekIdx: index("history_project_id_projek_idx").on(t.id_projek),
  })
);

// Opsi B: TopupTable hanya simpanan koperasi
// FK langsung ke UserTable (tidak lagi via WalletTable yang sudah dihapus)
export const TopupTable = pgTable(
  "topup",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_user: uuid("id_user")
      .notNull()
      .references(() => UserTable.id),
    nama: varchar("nama").notNull(),
    nama_bank: varchar("nama_bank"),
    no_rekening: varchar("no_rekening"),
    nama_pemilik_rekening: varchar("nama_pemilik_rekening"),
    bukti_pembayaran: text("bukti_pembayaran"),
    nominal: bigint("nominal", { mode: "bigint" }).notNull(),
    jenis: JenisTopup("jenis_topup").notNull(),
    status: StatusPembayaran("status_pembayaran").default("MENUNGGU KONFIRMASI"),
    idempotency_key: varchar("idempotency_key", { length: 128 }).unique(),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    idUserIdx: index("topup_id_user_idx").on(t.id_user),
    statusIdx: index("topup_status_idx").on(t.status),
  })
);

export const SignatureAdminTable = pgTable("signature_admin", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_user: uuid("id_user")
    .notNull()
    .references(() => UserTable.id),
  signature: text("signature"),
  created_at: timestamp("created_at").notNull().defaultNow(),
});

export const ChartProjectTable = pgTable("chart_project", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_projek: uuid("id_projek")
    .notNull()
    .references(() => ProjectTable.id),
  nominal: bigint("nominal", { mode: "bigint" }).notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  updated_at: timestamp("updated_at"),
});

export const ProjectWalletTable = pgTable(
  "project_wallet",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_projek: uuid("id_projek")
      .notNull()
      .references(() => ProjectTable.id)
      .unique(),
    dana_terkumpul: bigint("dana_terkumpul", { mode: "bigint" }).notNull().default(sql`0`),
    saldo: bigint("saldo", { mode: "bigint" }).notNull().default(sql`0`),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    idProjekIdx: index("project_wallet_id_projek_idx").on(t.id_projek),
  })
);

export const HistoryProjectWalletTable = pgTable("history_project_wallet", {
  id: uuid("id").primaryKey().defaultRandom(),
  id_project_wallet: uuid("id_project_wallet")
    .notNull()
    .references(() => ProjectWalletTable.id),
  nominal: bigint("nominal", { mode: "bigint" }).notNull(),
  dana_tersisa: bigint("dana_tersisa", { mode: "bigint" }).notNull(),
  deskripsi: text("deskripsi").notNull(),
  bukti_transfer: text("bukti_transfer"),
  created_at: timestamp("created_at").notNull().defaultNow(),
});

export const TokenHoldingTable = pgTable(
  "token_holding",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_user: uuid("id_user")
      .notNull()
      .references(() => UserTable.id),
    id_projek: uuid("id_projek")
      .notNull()
      .references(() => ProjectTable.id),
    jumlah_token: bigint("jumlah_token", { mode: "bigint" }).notNull().default(sql`0`),
    wallet_address: varchar("wallet_address", { length: 42 }),
    tx_hash: varchar("tx_hash", { length: 66 }),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    idUserIdx: index("token_holding_id_user_idx").on(t.id_user),
    idProjekIdx: index("token_holding_id_projek_idx").on(t.id_projek),
    userProjekIdx: index("token_holding_user_projek_idx").on(t.id_user, t.id_projek),
  })
);

export const AuditLogTable = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_user: uuid("id_user").references(() => UserTable.id),
    action: varchar("action", { length: 100 }).notNull(),
    entity: varchar("entity", { length: 100 }),
    entity_id: varchar("entity_id"),
    detail: text("detail"),
    ip_address: varchar("ip_address", { length: 45 }),
    created_at: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => ({
    idUserIdx: index("audit_log_id_user_idx").on(t.id_user),
    createdAtIdx: index("audit_log_created_at_idx").on(t.created_at),
  })
);

// ── Relations ─────────────────────────────────────────────────────────────────

export const usersRelations = relations(UserTable, ({ many }) => ({
  project: many(ProjectTable),
  otp: many(OtpTable),
  topup: many(TopupTable),
  tokenHolding: many(TokenHoldingTable),
}));

export const otpRelations = relations(OtpTable, ({ one }) => ({
  user: one(UserTable, { fields: [OtpTable.id_user], references: [UserTable.id] }),
}));

export const topupRelations = relations(TopupTable, ({ one }) => ({
  user: one(UserTable, { fields: [TopupTable.id_user], references: [UserTable.id] }),
}));

export const projectCategoryRelations = relations(ProjectCategoryTable, ({ many }) => ({
  project: many(ProjectTable),
}));

export const projectRelations = relations(ProjectTable, ({ one, many }) => ({
  user: one(UserTable, { fields: [ProjectTable.id_user], references: [UserTable.id] }),
  category: one(ProjectCategoryTable, {
    fields: [ProjectTable.id_kategori],
    references: [ProjectCategoryTable.id],
  }),
  document: many(SupportDocumentTable),
  report: many(ProjectReportTable),
  mutation: many(ProjectMutationReportTable),
  history: many(HistoryProjectTable),
  wallet: one(ProjectWalletTable),
  tokenHolding: many(TokenHoldingTable),
}));

export const supportDocumentRelations = relations(SupportDocumentTable, ({ one }) => ({
  project: one(ProjectTable, {
    fields: [SupportDocumentTable.id_projek],
    references: [ProjectTable.id],
  }),
}));

export const projectReportRelations = relations(ProjectReportTable, ({ one }) => ({
  project: one(ProjectTable, {
    fields: [ProjectReportTable.id_projek],
    references: [ProjectTable.id],
  }),
}));

export const projectMutationRelations = relations(ProjectMutationReportTable, ({ one }) => ({
  project: one(ProjectTable, {
    fields: [ProjectMutationReportTable.id_projek],
    references: [ProjectTable.id],
  }),
}));

export const historyProjectRelations = relations(HistoryProjectTable, ({ one }) => ({
  project: one(ProjectTable, {
    fields: [HistoryProjectTable.id_projek],
    references: [ProjectTable.id],
  }),
}));

export const projectWalletRelations = relations(ProjectWalletTable, ({ one, many }) => ({
  project: one(ProjectTable, {
    fields: [ProjectWalletTable.id_projek],
    references: [ProjectTable.id],
  }),
  history: many(HistoryProjectWalletTable),
}));

export const historyProjectWalletRelations = relations(HistoryProjectWalletTable, ({ one }) => ({
  projectWallet: one(ProjectWalletTable, {
    fields: [HistoryProjectWalletTable.id_project_wallet],
    references: [ProjectWalletTable.id],
  }),
}));

export const tokenHoldingRelations = relations(TokenHoldingTable, ({ one }) => ({
  user: one(UserTable, { fields: [TokenHoldingTable.id_user], references: [UserTable.id] }),
  project: one(ProjectTable, {
    fields: [TokenHoldingTable.id_projek],
    references: [ProjectTable.id],
  }),
}));