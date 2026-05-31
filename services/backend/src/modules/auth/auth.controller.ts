import { Request, Response, NextFunction } from "express";
import * as authService from "./auth.service.js";
import { created, ok } from "../../shared/response.js";

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const files = req.files as Record<string, Express.Multer.File[]>;
    const body = {
      ...req.body,
      foto_diri: files?.foto_diri?.[0]
        ? `/uploads/foto_diri/${files.foto_diri[0].filename}`
        : undefined,
      foto_ktp: files?.foto_ktp?.[0]
        ? `/uploads/foto_ktp/${files.foto_ktp[0].filename}`
        : undefined,
      foto_profile: files?.foto_profile?.[0]
        ? `/uploads/foto_profile/${files.foto_profile[0].filename}`
        : null,
    };

    const result = await authService.register(body);
    return created(res, result, "Registrasi berhasil. Cek WhatsApp untuk kode OTP.");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function verifyOtp(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.verifyOtpRegister(req.body.user_id, req.body.otp);
    return ok(res, null, "Verifikasi berhasil. Menunggu konfirmasi admin.");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function resendOtp(req: Request, res: Response, next: NextFunction) {
  try {
    await authService.resendOtp(req.body.user_id);
    return ok(res, null, "OTP baru telah dikirim ke WhatsApp Anda.");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.login(req.body);
    return ok(res, result, "Login berhasil");
  } catch (e: any) {
    if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
    next(e);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization!.split(" ")[1];
    await authService.logout(token);
    return ok(res, null, "Logout berhasil");
  } catch (e) {
    next(e);
  }
}
