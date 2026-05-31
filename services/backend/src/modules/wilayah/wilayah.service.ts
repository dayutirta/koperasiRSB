import { cached, CacheKey } from "../../shared/cache.js";
import {
  getProvinces as _getProvinces,
  getRegencies as _getRegencies,
  getDistricts as _getDistricts,
  getVillages as _getVillages,
} from "idn-area-data";

// Cache 24 jam — data wilayah hampir tidak pernah berubah
const WILAYAH_TTL = 60 * 60 * 24;

export async function getProvinces() {
  return cached(CacheKey.wilayahProvinces, async () => {
    return _getProvinces();
  }, WILAYAH_TTL);
}

export async function getRegencies(provinceCode: string) {
  if (!provinceCode) {
    throw Object.assign(new Error("Province code wajib diisi"), { statusCode: 400 });
  }

  return cached(CacheKey.wilayahRegencies(provinceCode), async () => {
    const data = await _getRegencies({ filter: { province_code: provinceCode } });
    if (!data.length) {
      throw Object.assign(new Error("Provinsi tidak ditemukan"), { statusCode: 404 });
    }
    return data;
  }, WILAYAH_TTL);
}

export async function getDistricts(regencyCode: string) {
  if (!regencyCode) {
    throw Object.assign(new Error("Regency code wajib diisi"), { statusCode: 400 });
  }

  return cached(CacheKey.wilayahDistricts(regencyCode), async () => {
    const data = await _getDistricts({ filter: { regency_code: regencyCode } });
    if (!data.length) {
      throw Object.assign(new Error("Kabupaten/kota tidak ditemukan"), { statusCode: 404 });
    }
    return data;
  }, WILAYAH_TTL);
}

export async function getVillages(districtCode: string) {
  if (!districtCode) {
    throw Object.assign(new Error("District code wajib diisi"), { statusCode: 400 });
  }

  return cached(CacheKey.wilayahVillages(districtCode), async () => {
    const data = await _getVillages({ filter: { district_code: districtCode } });
    if (!data.length) {
      throw Object.assign(new Error("Kecamatan tidak ditemukan"), { statusCode: 404 });
    }
    return data;
  }, WILAYAH_TTL);
}