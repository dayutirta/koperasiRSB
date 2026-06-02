import {
  createSign,
  createPrivateKey,
  createHash,
  createHmac,
} from "crypto";
import { env } from "../config/env.js";

// ── Timestamp Helpers ────────────────────────────────────────────────────────

/** UTC Z — untuk TOKEN REQUEST BRI (terbukti sukses di sandbox) */
export function nowISOForToken(): string {
  return new Date().toISOString();
}

/** WIB +07:00 — untuk REQUEST API setelah dapat token */
export function nowWIB(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = new Date(date.getTime() + 7 * 3_600_000);
  return (
    d.getUTCFullYear() +
    "-" +
    pad(d.getUTCMonth() + 1) +
    "-" +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    ":" +
    pad(d.getUTCMinutes()) +
    ":" +
    pad(d.getUTCSeconds()) +
    "+07:00"
  );
}

// ── BRI Private Key ──────────────────────────────────────────────────────────

let _briPrivateKey: ReturnType<typeof createPrivateKey> | null = null;

function loadBriPrivateKey() {
  if (_briPrivateKey) return _briPrivateKey;

  const rawPem = env.bri.privateKey;
  if (!rawPem) throw new Error("[CRYPTO] BRI_PRIVATE_KEY belum diset di .env");

  const pem = rawPem.replace(/\\n/g, "\n");

  if (pem.includes("BEGIN RSA PRIVATE KEY")) {
    const b64 = pem
      .split("\n")
      .filter((l) => l && !l.startsWith("-----"))
      .join("");
    const der = Buffer.from(b64, "base64");
    _briPrivateKey = createPrivateKey({ key: der, format: "der", type: "pkcs1" });
  } else if (pem.includes("BEGIN PRIVATE KEY")) {
    _briPrivateKey = createPrivateKey({ key: pem, format: "pem" });
  } else {
    throw new Error("[CRYPTO] BRI_PRIVATE_KEY format tidak dikenali");
  }

  return _briPrivateKey;
}

// ── BRI Token Signature (RSA-SHA256) ─────────────────────────────────────────

/** stringToSign: clientId + "|" + timestamp (UTC Z) */
export function signBriToken(timestamp: string): string {
  const payload = `${env.bri.clientId}|${timestamp}`;
  const signer = createSign("SHA256");
  signer.update(payload, "utf8");
  return signer.sign(loadBriPrivateKey(), "base64");
}

// ── BRI Request Signature (HMAC-SHA512) ──────────────────────────────────────

/**
 * stringToSign = METHOD:path:accessToken:bodyHash:timestamp
 * accessToken adalah RAW token, TANPA "Bearer " prefix.
 */
export function signBriRequest(params: {
  method: string;
  path: string;
  accessToken: string;
  body: unknown;
  timestamp: string;
}): string {
  const bodyStr =
    params.body
      ? typeof params.body === "string"
        ? params.body
        : JSON.stringify(params.body)
      : "";

  const bodyHash = createHash("sha256")
    .update(bodyStr, "utf8")
    .digest("hex")
    .toLowerCase();

  const stringToSign = [
    params.method.toUpperCase(),
    params.path,
    params.accessToken,
    bodyHash,
    params.timestamp,
  ].join(":");

  const hmac = createHmac("sha512", env.bri.clientSecret);
  hmac.update(stringToSign, "utf8");
  return hmac.digest("base64");
}
