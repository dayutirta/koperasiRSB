import { Request, Response, NextFunction } from "express";
import * as service from "./project-report.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function createProjectReport(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.createProjectReport(req.body);
    return created(res, result, result.message);
  } catch (e: any) { handle(e, res, next); }
}

export async function getAllProjectReports(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getAllProjectReports(req.query.search as string | undefined);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getProjectReportById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getProjectReportById(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getProjectReportsByProjectId(req: Request, res: Response, next: NextFunction) {
  try {
    const jenis = req.query.jenis as "UNTUNG" | "RUGI" | undefined;
    const data = await service.getProjectReportsByProjectId(req.params.projectId, jenis);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
