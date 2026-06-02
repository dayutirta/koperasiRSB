/**
 * VA (Virtual Account) Service
 *
 * Menangani notifikasi pembayaran VA dari BRI SNAP BI.
 * Saat user bayar ke nomor VA → BRI kirim webhook ke endpoint ini
 * → saldo user otomatis bertambah tanpa perlu konfirmasi admin.
 *
 * STATUS: Menunggu aktivasi VA dari BRI (pending BRI approval)
 * AKTIFKAN: Set VA_ENABLED=true di .env saat BRI sudah aktif
 */
import crypto from "crypto";
import { db } from "../../config/database.js";
import { TopupTable, WalletTable } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { walletService } from "../wallet/wallet.service.js";
import { env } from "../../config/env.js";

// ── Tipe payload dari BRI SNAP VA webhook ────────────────────────────────────

export interface BriVaPaymentNotif {
  partnerServiceId: string;        // ID partner = BRI_PARTNER_SERVICE_ID
  customerNo: string;              // Nomor unik per user (bagian dari VA)
  virtualAccountNo: string;        // Full VA number
  virtualAccountName: string;
  trxId: string;                   // Reference BRI
  paymentRequestId: string;
  paidAmount: {
    value: string;                 // "100000.00"
    currency: string;              // "IDR"
  };
  totalAmount: {
    value: string;
    currency: string;
  };
  trxDateTime: string;             // Waktu transaksi dari BRI
  referenceNo: string;             // BRI reference number
  additionalInfo?: {
    userId?: string;               // id_user disimpan di additionalInfo saat VA dibuat
    [key: string]: unknown;
  };
}

// ── Verifikasi signature BRI SNAP ────────────────────────────────────────────

/**
 * Verifikasi X-SIGNATURE dari BRI menggunakan HMAC-SHA512.
 * Format stringToSign: METHOD:PATH:ACCESS_TOKEN:BODY_HASH:TIMESTAMP
 */
export function verifyBriSignature(params: {
  signature: string;
  timestamp: string;
  body: string;
}): boolean {
  if (!env.bri.clientSecret) return false;

  // Di webhook, BRI tidak kirim access token — gunakan client secret langsung
  const bodyHash = crypto
    .createHash("sha256")
    .update(params.body, "utf8")
    .digest("hex")
    .toLowerCase();

  const stringToSign = `POST:/snap/v1.0/transfer-va/payment:${bodyHash}:${params.timestamp}`;

  const expected = crypto
    .createHmac("sha512", env.bri.clientSecret)
    .update(stringToSign, "utf8")
    .digest("base64");

  // Timing-safe compare untuk cegah timing attack
  try {
    return crypto.timingSafeEqual(
      Buffer.from(params.signature),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}

// ── Proses notifikasi pembayaran VA ──────────────────────────────────────────

export async function processVaPayment(notif: BriVaPaymentNotif) {
  // Ambil userId dari additionalInfo (disimpan saat VA dibuat)
  const userId = notif.additionalInfo?.userId as string | undefined;

  if (!userId) {
    throw new Error(`userId tidak ditemukan di additionalInfo VA ${notif.virtualAccountNo}`);
  }

  // Cari wallet user
  const wallet = await walletService.getByUserId(userId);
  if (!wallet) {
    throw new Error(`Wallet tidak ditemukan untuk userId ${userId}`);
  }

  const nominal = Math.round(parseFloat(notif.paidAmount.value));
  if (!nominal || nominal <= 0) {
    throw new Error(`Nominal tidak valid: ${notif.paidAmount.value}`);
  }

  // Cek idempotency — pakai trxId dari BRI sebagai idempotency key
  const idempotencyKey = `va-${notif.trxId}`;
  const existing = await db.query.TopupTable.findFirst({
    where: eq(TopupTable.idempotency_key, idempotencyKey),
    columns: { id: true, status: true },
  });

  if (existing) {
    console.log(`[VA] Duplikat notif trxId ${notif.trxId}, skip`);
    return { already_processed: true, topup_id: existing.id };
  }

  // Tambah saldo + catat transaksi
  const updatedWallet = await walletService.credit(wallet.id, BigInt(nominal));

  const [topup] = await db.insert(TopupTable).values({
    id_wallet: wallet.id,
    id_user: userId,
    nama: notif.virtualAccountName,
    jenis: "TOPUP SALDO",
    nominal: BigInt(nominal),
    saldo_sebelum: wallet.saldo,
    saldo_sesudah: updatedWallet.saldo,
    status: "SUKSES",
    keterangan: `Auto topup via VA BRI - ${notif.virtualAccountNo}`,
    bri_reference_no: notif.referenceNo,
    bri_partner_ref: notif.trxId,
    idempotency_key: idempotencyKey,
    confirmed_at: new Date(),
  }).returning();

  console.log(`[VA] Topup otomatis berhasil: user=${userId} nominal=${nominal} ref=${notif.referenceNo}`);

  return {
    already_processed: false,
    topup_id: topup.id,
    wallet_id: wallet.id,
    nominal,
    saldo_sesudah: Number(updatedWallet.saldo),
  };
}