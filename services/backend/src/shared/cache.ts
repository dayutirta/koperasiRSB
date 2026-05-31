import { redis } from "../config/redis.js";

const CACHE_PREFIX = "cache:";

/**
 * Get-or-set cache pattern.
 * Jika key ada di Redis → return langsung (tidak query DB).
 * Jika tidak ada → jalankan fn(), simpan hasilnya, return.
 *
 * @param key   Cache key (tanpa prefix)
 * @param fn    Fungsi async yang query DB / sumber data
 * @param ttl   TTL dalam detik (default 120 = 2 menit)
 */
export async function cached<T>(key: string, fn: () => Promise<T>, ttl = 120): Promise<T> {
  const fullKey = `${CACHE_PREFIX}${key}`;

  const hit = await redis.get(fullKey);
  if (hit) {
    return JSON.parse(hit) as T;
  }

  const data = await fn();
  await redis.set(fullKey, JSON.stringify(data), { EX: ttl });
  return data;
}

/**
 * Invalidate (hapus) cache key tertentu.
 * Dipanggil setiap ada perubahan data yang di-cache.
 */
export async function invalidate(key: string): Promise<void> {
  await redis.del(`${CACHE_PREFIX}${key}`);
}

/**
 * Invalidate semua cache dengan prefix tertentu.
 * Contoh: invalidatePattern("project:funding:") → hapus semua project funding cache.
 */
export async function invalidatePattern(pattern: string): Promise<void> {
  const keys = await redis.keys(`${CACHE_PREFIX}${pattern}*`);
  if (keys.length > 0) {
    await redis.del(keys);
  }
}

// ── Key constants — supaya tidak typo di mana-mana ──────────────────────────

export const CacheKey = {
  dashboard: "dashboard:stats",
  projectFunding: (projectId: string) => `project:funding:${projectId}`,
  projectList: "project:list",
  categoryList: "category:list",
  wilayahProvinces: "wilayah:provinces",
  wilayahRegencies: (provinceCode: string) => `wilayah:regencies:${provinceCode}`,
  wilayahDistricts: (regencyCode: string) => `wilayah:districts:${regencyCode}`,
  wilayahVillages: (districtCode: string) => `wilayah:villages:${districtCode}`,
};
