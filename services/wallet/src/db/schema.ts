import { relations, sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  varchar,
  bigint,
  text,
  timestamp,
  pgEnum,
  index,
  boolean,
} from "drizzle-orm/pg-core";

// ── Enums ────────────────────────────────────────────────────────────────────

export const WalletStatus = pgEnum("wallet_status", [
  "AKTIF",
  "NONAKTIF",
  "DIBLOKIR",
]);

/**
 * Jenis transaksi di Wallet Service.
 *
 * TOPUP SALDO    — user menambah saldo (konfirmasi admin)
 * WITHDRAW       — user menarik saldo ke rekening (konfirmasi admin + transfer BRI)
 * DEBIT          — saldo dikurangi saat beli token (dipanggil backend koperasi)
 * REFUND         — saldo dikembalikan jika transaksi gagal (compensating)
 * UPGRADE USER   — topup khusus Rp 1.000.000 untuk upgrade ke PLATINUM
 */
export const JenisTopup = pgEnum("ws_jenis_topup", [
  "TOPUP SALDO",
  "WITHDRAW",
  "DEBIT",
  "REFUND",
  "UPGRADE USER",
]);

export const StatusTopup = pgEnum("ws_status_topup", [
  "MENUNGGU KONFIRMASI", // default setelah create
  "DIPROSES",           // admin sedang proses (khusus withdraw)
  "SUKSES",
  "GAGAL",
  "DIBATALKAN",
]);

// ── Wallet Table ─────────────────────────────────────────────────────────────

/**
 * Satu user → satu wallet.
 * id_user adalah UUID user dari backend koperasi (tidak ada FK karena DB terpisah).
 * account_no adalah nomor rekening BRI koperasi yang ter-link ke wallet ini.
 */
export const WalletTable = pgTable(
  "wallet",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_user: varchar("id_user", { length: 36 }).notNull().unique(),
    nama: varchar("nama", { length: 255 }).notNull(),
    saldo: bigint("saldo", { mode: "bigint" }).notNull().default(sql`0`),
    status: WalletStatus("wallet_status").notNull().default("AKTIF"),
    // Nomor rekening BRI koperasi yang terhubung (untuk balance inquiry)
    account_no: varchar("account_no", { length: 30 }),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
  },
  (t) => ({
    idUserIdx: index("wallet_id_user_idx").on(t.id_user),
    statusIdx: index("wallet_status_idx").on(t.status),
  })
);

// ── Topup / Transaksi Table ──────────────────────────────────────────────────

/**
 * Semua transaksi saldo user: topup, withdraw, debit, refund, upgrade.
 *
 * Untuk TOPUP SALDO / UPGRADE USER:
 *   - User upload bukti_pembayaran
 *   - Admin konfirmasi → status SUKSES → saldo wallet bertambah
 *
 * Untuk WITHDRAW:
 *   - User request → status MENUNGGU KONFIRMASI
 *   - Admin konfirmasi → transfer BRI (intrabank/interbank) → status SUKSES
 *   - Bukti transfer BRI disimpan di bukti_transfer
 *
 * Untuk DEBIT / REFUND:
 *   - Dipanggil langsung oleh backend koperasi (service-to-service)
 *   - Status langsung SUKSES jika saldo cukup
 *
 * bri_reference_no → referensi transaksi dari BRI SNAP BI
 * idempotency_key  → UUID unik per request, cegah double process
 */
export const TopupTable = pgTable(
  "ws_topup",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    id_wallet: uuid("id_wallet")
      .notNull()
      .references(() => WalletTable.id),
    id_user: varchar("id_user", { length: 36 }).notNull(),
    nama: varchar("nama", { length: 255 }).notNull(),

    // Detail transaksi
    jenis: JenisTopup("ws_jenis_topup").notNull(),
    nominal: bigint("nominal", { mode: "bigint" }).notNull(),
    saldo_sebelum: bigint("saldo_sebelum", { mode: "bigint" }).notNull().default(sql`0`),
    saldo_sesudah: bigint("saldo_sesudah", { mode: "bigint" }).notNull().default(sql`0`),
    status: StatusTopup("ws_status_topup").notNull().default("MENUNGGU KONFIRMASI"),
    keterangan: text("keterangan"),

    // Info rekening tujuan (untuk WITHDRAW)
    nama_bank: varchar("nama_bank", { length: 100 }),
    no_rekening: varchar("no_rekening", { length: 30 }),
    nama_pemilik_rekening: varchar("nama_pemilik_rekening", { length: 255 }),
    bank_code: varchar("bank_code", { length: 10 }), // kode bank BI untuk interbank

    // Bukti & referensi
    bukti_pembayaran: text("bukti_pembayaran"),    // path file upload dari user
    bukti_transfer: text("bukti_transfer"),         // path file upload dari admin (withdraw)
    bri_reference_no: varchar("bri_reference_no", { length: 100 }),  // dari BRI SNAP
    bri_partner_ref: varchar("bri_partner_ref", { length: 100 }),

    // Idempotency
    idempotency_key: varchar("idempotency_key", { length: 128 }).unique(),

    // Timestamps
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at"),
    confirmed_at: timestamp("confirmed_at"),
  },
  (t) => ({
    idWalletIdx: index("ws_topup_id_wallet_idx").on(t.id_wallet),
    idUserIdx: index("ws_topup_id_user_idx").on(t.id_user),
    statusIdx: index("ws_topup_status_idx").on(t.status),
    jenisIdx: index("ws_topup_jenis_idx").on(t.jenis),
    idempotencyIdx: index("ws_topup_idempotency_idx").on(t.idempotency_key),
    createdAtIdx: index("ws_topup_created_at_idx").on(t.created_at),
  })
);

// ── Relations ─────────────────────────────────────────────────────────────────

export const walletRelations = relations(WalletTable, ({ many }) => ({
  topup: many(TopupTable),
}));

export const topupRelations = relations(TopupTable, ({ one }) => ({
  wallet: one(WalletTable, {
    fields: [TopupTable.id_wallet],
    references: [WalletTable.id],
  }),
}));

// ── Types ─────────────────────────────────────────────────────────────────────

export type Wallet = typeof WalletTable.$inferSelect;
export type NewWallet = typeof WalletTable.$inferInsert;
export type Topup = typeof TopupTable.$inferSelect;
export type NewTopup = typeof TopupTable.$inferInsert;
