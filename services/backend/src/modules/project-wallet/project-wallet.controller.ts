import { Request, Response, NextFunction } from "express";
import * as service from "./project-wallet.service.js";
import { ok } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getAllProjectWallet(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getAllProjectWallet(req.query.search as string | undefined);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getProjectWalletByProjectId(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getProjectWalletByProjectId(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function transferSaldo(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.transferSaldoProject(req.body, (req.file as any)?.path);
    return ok(res, result, result.message);
  } catch (e: any) { handle(e, res, next); }
}
