import { Request, Response, NextFunction } from "express";
import * as notifService from "./notification.service.js";
import { ok } from "../../shared/response.js";

export async function getMyActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await notifService.getUserActivity(
      req.user.id,
      req.query as Record<string, unknown>
    );
    return ok(res, data, "Success", meta);
  } catch (e) {
    next(e);
  }
}
