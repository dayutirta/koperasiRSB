import { Request, Response, NextFunction } from "express";
import * as service from "./history-project-wallet.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getHistoryByProjectWalletId(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getHistoryByProjectWalletId(req.params.projectWalletId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function createHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.createHistoryProjectWallet(req.body, (req.file as any)?.path);
    return created(res, result, "History berhasil dibuat");
  } catch (e: any) { handle(e, res, next); }
}
