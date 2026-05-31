import { Request, Response, NextFunction } from "express";
import * as service from "./history-project.service.js";
import { ok } from "../../shared/response.js";

export async function getHistoryByProjectId(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getHistoryByProjectId(req.params.projectId);
    return ok(res, data);
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}
