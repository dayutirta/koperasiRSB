import { Request, Response, NextFunction } from "express";
import * as service from "./agreement-letter.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function createAgreementLetter(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.createAgreementLetter(req.body);
    return created(res, result, "Surat perjanjian berhasil dibuat");
  } catch (e: any) { handle(e, res, next); }
}

export async function getAllAgreementLetters(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getAllAgreementLetters(req.query.search as string | undefined);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getAgreementByProjectId(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getAgreementByProjectId(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
