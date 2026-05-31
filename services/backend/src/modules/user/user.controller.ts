import { Request, Response, NextFunction } from "express";
import * as userService from "./user.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    return ok(res, await userService.getUserById(req.user.id));
  } catch (e: any) { handle(e, res, next); }
}

export async function getUserById(req: Request, res: Response, next: NextFunction) {
  try {
    return ok(res, await userService.getUserById(req.params.id));
  } catch (e: any) { handle(e, res, next); }
}

export async function getAllUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await userService.getAllUsers(req.query as Record<string, unknown>);
    return ok(res, data, "Success", meta);
  } catch (e: any) { handle(e, res, next); }
}

export async function countUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const total = await userService.countUsers();
    return ok(res, { total });
  } catch (e: any) { handle(e, res, next); }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const updated = await userService.updateProfile(req.user.id, req.body, {
      foto_profile: files?.foto_profile?.[0]?.path,
      foto_diri: files?.foto_diri?.[0]?.path,
      foto_ktp: files?.foto_ktp?.[0]?.path,
      signature: files?.signature?.[0]?.path,
    });
    return ok(res, updated, "Profil berhasil diperbarui");
  } catch (e: any) { handle(e, res, next); }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.updateStatus(req.params.id, req.body);
    return ok(res, null, "Status user diperbarui");
  } catch (e: any) { handle(e, res, next); }
}

export async function updateRole(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.updateRole(req.params.id, req.body);
    return ok(res, null, "Role user diperbarui");
  } catch (e: any) { handle(e, res, next); }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.changePassword(req.user.id, req.body);
    return ok(res, null, "Password berhasil diubah");
  } catch (e: any) { handle(e, res, next); }
}

export async function rejectUser(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.rejectUser(req.params.id, req.body.message);
    return ok(res, null, "User berhasil ditolak");
  } catch (e: any) { handle(e, res, next); }
}

export async function upgradeToPlalinum(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await userService.upgradeUserToPlatinum(
      req.user.id,
      req.body,
      req.body.nominal,
      (req.file as any)?.path ?? ""
    );
    return created(res, result, result.message);
  } catch (e: any) { handle(e, res, next); }
}

export async function accUpgrade(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await userService.accUpgradeUserToPlatinum(req.body.topup_id);
    return ok(res, result, result.message);
  } catch (e: any) { handle(e, res, next); }
}

export async function deleteUser(req: Request, res: Response, next: NextFunction) {
  try {
    await userService.softDeleteUser(req.params.id);
    return ok(res, null, "User berhasil dihapus");
  } catch (e: any) { handle(e, res, next); }
}
