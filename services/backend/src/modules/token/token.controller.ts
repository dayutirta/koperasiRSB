import { Request, Response, NextFunction } from "express";
import * as tokenService from "./token.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function buyToken(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await tokenService.buyToken(req.user.id, req.body);
    return created(res, result, result.message);
  } catch (e: any) { handle(e, res, next); }
}

export async function claimDividen(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await tokenService.claimDividen(req.user.id, req.body.project_id);
    return ok(res, result, "Klaim dividen berhasil");
  } catch (e: any) { handle(e, res, next); }
}

export async function getMyTokens(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await tokenService.getMyTokens(req.user.id, req.query as Record<string, unknown>);
    return ok(res, data, "Success", meta);
  } catch (e: any) { handle(e, res, next); }
}

export async function getProjectFundingProgress(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await tokenService.getProjectFundingProgress(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
