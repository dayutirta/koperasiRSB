import { Request, Response, NextFunction } from "express";
import * as service from "./mutation.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function createMutation(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await service.createMutation(req.body, (req.file as any)?.path);
    return created(res, result, result.message);
  } catch (e: any) { handle(e, res, next); }
}

export async function getAllMutations(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getAllMutations(req.query.search as string | undefined);
    return ok(res, Object.values(data));
  } catch (e: any) { handle(e, res, next); }
}

export async function getMutationById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getMutationById(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getMutationsByProject(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await service.getMutationsByProjectId(req.params.projectId);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}
