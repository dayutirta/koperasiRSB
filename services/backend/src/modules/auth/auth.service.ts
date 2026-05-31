import { db } from "../../config/database.js";
import { UserTable } from "../../db/schema.js";
import { eq, isNull, and } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { generateToken, blacklistToken } from "../../shared/jwt.js";
import { generateOtp, saveOtp, verifyOtp, otpExists, otpTtl } from "../../shared/otp.js";
import { sendOtpWA } from "../notification/baileys/baileys.service.js";
import type { RegisterInput, LoginInput } from "./auth.validation.js";

// ── Register ─────────────────────────────────────────────────────────────────

export async function register(input: RegisterInput) {
  const hashedPassword = await bcrypt.hash(input.password, 12);

  try {
    const [user] = await db
      .insert(UserTable)
      .values({
        ...input,
        password: hashedPassword,
        // CRIT-011: role selalu BASIC dari register
        role: "BASIC",
        status: "OTP TERKIRIM",
      })
      .returning({ id: UserTable.id, no_hp: UserTable.no_hp });

    // Generate + simpan OTP ke Redis (TTL 5 menit)
    const otp = generateOtp();
    await saveOtp(user.id, otp);

    // Kirim via WA
    await sendOtpWA(user.no_hp, otp);

    return { id: user.id };
  } catch (e: any) {
    if (e.code === "23505" && e.detail?.includes("no_hp")) {
      throw Object.assign(new Error("Nomor HP sudah terdaftar"), { statusCode: 409 });
    }
    throw e;
  }
}

// ── Verify OTP ───────────────────────────────────────────────────────────────

export async function verifyOtpRegister(userId: string, otp: string) {
  const valid = await verifyOtp(userId, otp);
  if (!valid) {
    throw Object.assign(
      new Error("Kode OTP salah atau sudah kedaluwarsa"),
      { statusCode: 400 }
    );
  }

  // Update status ke MENUNGGU KONFIRMASI — admin yang aktivasi selanjutnya
  await db
    .update(UserTable)
    .set({ status: "MENUNGGU KONFIRMASI", updated_at: new Date() })
    .where(eq(UserTable.id, userId));
}

// ── Resend OTP — throttle: tidak bisa kirim ulang selama OTP lama masih aktif ─

export async function resendOtp(userId: string) {
  const [user] = await db
    .select({ id: UserTable.id, no_hp: UserTable.no_hp, status: UserTable.status })
    .from(UserTable)
    .where(eq(UserTable.id, userId))
    .limit(1);

  if (!user) throw Object.assign(new Error("User tidak ditemukan"), { statusCode: 404 });

  if (user.status !== "OTP TERKIRIM") {
    throw Object.assign(new Error("OTP hanya bisa dikirim ulang untuk akun yang belum terverifikasi"), { statusCode: 400 });
  }

  // Throttle: cek apakah OTP lama masih aktif
  if (await otpExists(userId)) {
    const ttl = await otpTtl(userId);
    throw Object.assign(
      new Error(`OTP masih aktif. Coba lagi dalam ${ttl} detik.`),
      { statusCode: 429 }
    );
  }

  const otp = generateOtp();
  await saveOtp(userId, otp);
  await sendOtpWA(user.no_hp, otp);
}

// ── Login ────────────────────────────────────────────────────────────────────

export async function login(input: LoginInput) {
  const [user] = await db
    .select()
    .from(UserTable)
    .where(and(eq(UserTable.no_hp, input.no_hp), isNull(UserTable.deleted_at)))
    .limit(1);

  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw Object.assign(new Error("Nomor HP atau password salah"), { statusCode: 401 });
  }

  if (user.status === "OTP TERKIRIM") {
    throw Object.assign(new Error("Akun belum diverifikasi. Cek WhatsApp untuk kode OTP."), { statusCode: 403 });
  }

  if (user.status === "TIDAK AKTIF" || user.status === "DITOLAK") {
    throw Object.assign(new Error(`Akun Anda berstatus: ${user.status}`), { statusCode: 403 });
  }

  if (user.status === "MENUNGGU KONFIRMASI") {
    throw Object.assign(new Error("Akun menunggu konfirmasi admin."), { statusCode: 403 });
  }

  const token = generateToken({ id: user.id, role: user.role, status: user.status });
  return {
    token,
    user: { id: user.id, nama: user.nama, role: user.role, status: user.status },
  };
}

// ── Logout — blacklist token ke Redis ────────────────────────────────────────

export async function logout(token: string) {
  await blacklistToken(token);
}
