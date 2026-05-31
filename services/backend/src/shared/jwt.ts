import jwt from "jsonwebtoken";
import { redis } from "../config/redis.js";
import { env } from "../config/env.js";

export interface JwtPayload {
  id: string;
  role: string;
  status: string;
}

// HIGH-004: requireEnv sudah throw di config/env.ts — tidak ada fallback di sini
const SECRET = env.JWT_SECRET;
const EXPIRES_IN = env.JWT_EXPIRES_IN;

export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, SECRET, { expiresIn: EXPIRES_IN } as jwt.SignOptions);
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, SECRET) as JwtPayload;
}

export function decodeToken(token: string): jwt.JwtPayload | null {
  return jwt.decode(token) as jwt.JwtPayload | null;
}

// CRIT-005: blacklist di Redis, bukan in-memory
const BLACKLIST_PREFIX = "jwt:blacklist:";

export async function blacklistToken(token: string): Promise<void> {
  const decoded = decodeToken(token);
  if (!decoded?.exp) throw new Error("Invalid token structure");

  const ttlSeconds = decoded.exp - Math.floor(Date.now() / 1000);
  if (ttlSeconds <= 0) return; // already expired, no need to store

  await redis.set(`${BLACKLIST_PREFIX}${token}`, "1", { EX: ttlSeconds });
}

export async function isBlacklisted(token: string): Promise<boolean> {
  const result = await redis.get(`${BLACKLIST_PREFIX}${token}`);
  return result !== null;
}
