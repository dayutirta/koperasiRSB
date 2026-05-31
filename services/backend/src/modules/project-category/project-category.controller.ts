import { Request, Response, NextFunction } from "express";
import * as categoryService from "./project-category.service.js";
import { ok, created } from "../../shared/response.js";

export async function createCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await categoryService.createCategory(req.body);
    return created(res, result, "Kategori berhasil dibuat");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function getAllCategories(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await categoryService.getAllCategories(req.query.search as string | undefined);
    return ok(res, data);
  } catch (e) { next(e); }
}

export async function getCategoryById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await categoryService.getCategoryById(req.params.id);
    return ok(res, data);
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function updateCategory(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await categoryService.updateCategory(req.body);
    return ok(res, result, "Kategori berhasil diperbarui");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function deleteCategory(req: Request, res: Response, next: NextFunction) {
  try {
    await categoryService.deleteCategory(req.body.id);
    return ok(res, null, "Kategori berhasil dihapus");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}
