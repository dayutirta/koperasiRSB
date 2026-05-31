import { Request, Response, NextFunction } from "express";
import * as service from "./history-token.service.js";
import { ok } from "../../shared/response.js";

export async function getHistoryToken(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId } = req.params;
    const data = await service.getHistoryTokenByUserAndProject(req.user.id, projectId);
    return ok(res, data);
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}
