import { Request, Response, NextFunction } from "express";
import * as projectService from "./project.service.js";
import { ok, created, notFound } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function createProject(req: Request, res: Response, next: NextFunction) {
  try {
    const files = req.files as Record<string, Express.Multer.File[]>;
    const result = await projectService.createProject(req.user.id, req.body, {
      brosur: files?.brosur_produk?.[0]?.path,
      proyeksi: files?.dokumen_proyeksi?.[0]?.path,
      prospektus: files?.dokumen_prospektus?.[0]?.path,
      dokumen: (files?.dokumen_pendukung ?? []).map((f) => f.path),
    });
    return created(res, result, "Project berhasil dibuat");
  } catch (e: any) { handle(e, res, next); }
}

export async function getAllProjects(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await projectService.getAllProjects(req.query as Record<string, unknown>);
    return ok(res, data, "Success", meta);
  } catch (e: any) { handle(e, res, next); }
}

export async function getProjectById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await projectService.getProjectById(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getMyProjects(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await projectService.getProjectByUserId(req.user.id, req.query as Record<string, unknown>);
    return ok(res, data, "Success", meta);
  } catch (e: any) { handle(e, res, next); }
}

export async function updateProject(req: Request, res: Response, next: NextFunction) {
  try {
    await projectService.updateProject(req.user.id, req.body);
    return ok(res, null, "Project berhasil diperbarui");
  } catch (e: any) { handle(e, res, next); }
}

export async function reviewProject(req: Request, res: Response, next: NextFunction) {
  try {
    await projectService.reviewProject(req.params.id, req.body);
    return ok(res, null, "Review berhasil");
  } catch (e: any) { handle(e, res, next); }
}

export async function approveProject(req: Request, res: Response, next: NextFunction) {
  try {
    await projectService.approveProject(req.params.id, req.body);
    return ok(res, null, "Project disetujui");
  } catch (e: any) { handle(e, res, next); }
}

export async function publishProject(req: Request, res: Response, next: NextFunction) {
  try {
    const files = req.files as Record<string, Express.Multer.File[]>;
    const prospektusPath = files?.dokumen_prospektus?.[0]?.path;
    await projectService.publishProject(req.params.id, req.body, prospektusPath);
    return ok(res, null, "Project berhasil dipublish");
  } catch (e: any) { handle(e, res, next); }
}

export async function completeProject(req: Request, res: Response, next: NextFunction) {
  try {
    await projectService.completeProject(req.params.id);
    return ok(res, null, "Project diselesaikan");
  } catch (e: any) { handle(e, res, next); }
}

export async function shareProfit(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await projectService.shareProfit(req.params.id);
    return ok(res, result);
  } catch (e: any) { handle(e, res, next); }
}

export async function getReviseKeterangan(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await projectService.getReviseKeterangan(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getUsersWithToken(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await projectService.getUsersWithTokenInProject(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getDokumenProspektus(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await projectService.getDokumenProspektus(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function getTotalProfit(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await projectService.getTotalProfit(req.params.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

export async function deleteProject(req: Request, res: Response, next: NextFunction) {
  try {
    await projectService.softDeleteProject(req.params.id);
    return ok(res, null, "Project dihapus");
  } catch (e: any) { handle(e, res, next); }
}
