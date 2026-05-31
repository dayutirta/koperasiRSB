import { Request, Response, NextFunction } from "express";
import * as service from "./reporting.service.js";
import { ok } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getDashboardStats();
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getProjectSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getProjectSummary(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getMyWalletSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getUserWalletSummary(req.user.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
