import { Request, Response, NextFunction } from "express";
import * as wilayahService from "./wilayah.service.js";
import { ok } from "../../shared/response.js";

export async function getProvinces(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await wilayahService.getProvinces();
    return ok(res, data);
  } catch (e) { next(e); }
}

export async function getRegencies(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await wilayahService.getRegencies(req.params.province_code);
    return ok(res, data);
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function getDistricts(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await wilayahService.getDistricts(req.params.regency_code);
    return ok(res, data);
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function getVillages(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await wilayahService.getVillages(req.params.district_code);
    return ok(res, data);
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}
