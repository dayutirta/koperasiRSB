import { Request, Response, NextFunction } from "express";
import * as service from "./chart-token.service.js";
import { ok } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getMyMonthlyChart(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getMonthlyChartTokenByUserId(req.user.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getChartByProject(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getChartTokensByUserAndProject(req.user.id, req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getLatestChart(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getLatestChartToken(req.user.id, req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
