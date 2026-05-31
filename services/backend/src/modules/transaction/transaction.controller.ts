import { Request, Response, NextFunction } from "express";
import * as service from "./transaction.service.js";
import { ok } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getAllTransactions(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getAllTransactions(req.query.search as string | undefined);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getMyTransactions(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getTransactionsByUserId(req.user.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getTransactionsByProject(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getTransactionsByProjectId(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
