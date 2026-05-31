import {
  makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
} from "@whiskeysockets/baileys";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_DIR = path.join(__dirname, "../../../../auth_baileys");

let sock: ReturnType<typeof makeWASocket> | null = null;
let _qrCode: string | null = null;
let _isConnected = false;

// ── Internal helpers ─────────────────────────────────────────────────────────

async function resetAuthState(): Promise<void> {
  try {
    if (fs.existsSync(AUTH_DIR)) {
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
      console.log("[Baileys] Auth state reset.");
    }
  } catch (error) {
    console.error("[Baileys] Failed to reset auth state:", error);
  }
}

// ── Start socket (sama persis dengan kode lama, hanya lebih terstruktur) ────

export async function startSock(): Promise<void> {
  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
      version,
      printQRInTerminal: true,
      auth: state,
      browser: ["Ubuntu", "Chrome", "20.0.04"],
      connectTimeoutMs: 60000,
    });

    sock.ev.on("connection.update", async (update: any) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        _qrCode = qr;
        console.log("[Baileys] QR Code generated, scan to connect.");
      }

      if (connection === "close") {
        _isConnected = false;
        _qrCode = null;

        const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

        console.log("[Baileys] Connection closed. Status:", statusCode);

        if (statusCode === DisconnectReason.loggedOut) {
          console.log("[Baileys] Logged out. Resetting auth state...");
          await resetAuthState();
        }

        if (shouldReconnect) {
          console.log("[Baileys] Reconnecting in 5 seconds...");
          setTimeout(() => startSock(), 5000);
        }
      } else if (connection === "open") {
        _isConnected = true;
        _qrCode = null;
        console.log("[Baileys] ✅ WhatsApp connected.");
      }
    });

    sock.ev.on("creds.update", saveCreds);

    // Log pesan masuk (opsional, bisa di-comment kalau tidak perlu)
    sock.ev.on("messages.upsert", async (m: any) => {
      const msg = m.messages[0];
      if (!msg.key.fromMe && m.type === "notify") {
        console.log("[Baileys] Incoming from:", msg.key.remoteJid);
      }
    });
  } catch (error) {
    console.error("[Baileys] Error starting socket:", error);
    setTimeout(() => startSock(), 5000);
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Kirim pesan teks via WhatsApp.
 * Format nomor: "08xxxxxxxxxx" atau "628xxxxxxxxxx" atau "628xxx@s.whatsapp.net"
 */
export async function sendTextWA(number: string, message: string): Promise<void> {
  if (!_isConnected || !sock) {
    throw new Error("WhatsApp is not connected.");
  }

  const formattedNumber = number.includes("@")
    ? number
    : `${number.replace(/^0/, "62")}@s.whatsapp.net`;

  await sock.sendMessage(formattedNumber, { text: message });
  console.log(`[Baileys] ✅ Message sent to ${number}`);
}

/** Kirim OTP via WA — template pesan terpusat di sini */
export async function sendOtpWA(number: string, otp: string): Promise<void> {
  const message =
    `*Koperasi Digital*\n\n` +
    `Kode OTP verifikasi akun Anda:\n\n` +
    `*${otp}*\n\n` +
    `Kode berlaku selama *5 menit*.\n` +
    `Jangan bagikan kode ini kepada siapapun.`;

  await sendTextWA(number, message);
}

export function getConnectionStatus() {
  return {
    isConnected: _isConnected,
    hasQR: !!_qrCode,
    qrCode: _qrCode,
  };
}

export async function forceResetConnection(): Promise<void> {
  console.log("[Baileys] Force resetting connection...");

  if (sock) {
    try {
      await sock.logout();
    } catch {
      // logout error diabaikan
    }
  }

  await resetAuthState();
  _isConnected = false;
  _qrCode = null;

  console.log("[Baileys] Restarting in 2 seconds...");
  setTimeout(() => startSock(), 2000);
}
