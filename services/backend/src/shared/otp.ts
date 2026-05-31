import { redis } from "../config/redis.js";

const OTP_PREFIX = "otp:";
const OTP_TTL = 5 * 60; // 5 menit dalam detik

/** Generate 6-digit OTP */
export function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Simpan OTP ke Redis dengan TTL 5 menit.
 * Key: otp:{userId}
 * Setiap kali dipanggil, OTP lama otomatis tertimpa + TTL di-reset.
 */
export async function saveOtp(userId: string, otp: string): Promise<void> {
  await redis.set(`${OTP_PREFIX}${userId}`, otp, { EX: OTP_TTL });
}

/**
 * Verifikasi OTP.
 * Jika cocok → hapus dari Redis (single-use).
 * Jika tidak cocok → return false, tidak dihapus (user bisa coba lagi selama TTL).
 */
export async function verifyOtp(userId: string, inputOtp: string): Promise<boolean> {
  const stored = await redis.get(`${OTP_PREFIX}${userId}`);
  if (!stored) return false; // expired atau tidak ada

  if (stored !== inputOtp) return false;

  // Hapus setelah berhasil diverifikasi — single-use
  await redis.del(`${OTP_PREFIX}${userId}`);
  return true;
}

/** Hapus OTP paksa (misal: user request OTP baru) */
export async function deleteOtp(userId: string): Promise<void> {
  await redis.del(`${OTP_PREFIX}${userId}`);
}

/** Cek apakah OTP masih aktif (untuk throttle kirim ulang) */
export async function otpExists(userId: string): Promise<boolean> {
  const result = await redis.exists(`${OTP_PREFIX}${userId}`);
  return result === 1;
}

/** Sisa TTL dalam detik — untuk info "coba lagi dalam X detik" */
export async function otpTtl(userId: string): Promise<number> {
  return await redis.ttl(`${OTP_PREFIX}${userId}`);
}
