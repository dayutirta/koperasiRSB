import { Request, Response, NextFunction } from "express";
import * as service from "./chart-project.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getChartProjectById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getChartProjectById(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getMyMonthlyChart(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getMonthlyChartByUserId(req.user.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function addChartProject(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.addChartProject(req.body);
    return created(res, result, "Data chart berhasil ditambahkan");
  } catch (e: any) { handle(e, res, next); }
}
