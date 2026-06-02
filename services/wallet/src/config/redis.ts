import Redis from "ioredis";
import { env } from "./env.js";

let redisAvailable = false;

export const redis = new Redis(env.redis.url, {
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  lazyConnect: true,
  // Jangan auto-reconnect kalau Redis tidak ada — hindari spam error
  retryStrategy: (times) => {
    if (times > 2) return null; // stop retry setelah 2x
    return Math.min(times * 500, 2000);
  },
});

redis.on("error", () => {
  // Hanya log sekali
  if (redisAvailable) {
    console.warn("[Redis] Koneksi terputus — idempotency via DB fallback");
    redisAvailable = false;
  }
});

redis.on("connect", () => {
  redisAvailable = true;
  console.log("[Redis] Connected");
});

export function isRedisAvailable(): boolean {
  return redisAvailable && redis.status === "ready";
}
