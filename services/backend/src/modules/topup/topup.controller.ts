import { Request, Response, NextFunction } from "express";
import * as topupService from "./topup.service.js";
import { ok, created } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

// ── Topup Saldo (via Wallet Service) ─────────────────────────────────────────

export async function topupSaldo(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.createTopupSaldo(req.user.id, req.body, (req.file as any)?.path ?? "");
    return created(res, result, "Permintaan topup dikirim");
  } catch (e: any) { handle(e, res, next); }
}

export async function accTopupSaldo(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.accTopupSaldo(req.params.id);
    return ok(res, result, "Topup dikonfirmasi");
  } catch (e: any) { handle(e, res, next); }
}

export async function withdraw(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.createWithdraw(req.user.id, req.body);
    return created(res, result, "Permintaan penarikan dikirim");
  } catch (e: any) { handle(e, res, next); }
}

export async function accWithdraw(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.accWithdrawSaldo(req.params.id, (req.file as any)?.path);
    return ok(res, result, "Penarikan dikonfirmasi");
  } catch (e: any) { handle(e, res, next); }
}

export async function getWithdrawList(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.getWithdrawList();
    return ok(res, result);
  } catch (e: any) { handle(e, res, next); }
}

// ── Simpanan Wajib / Pokok (DB lokal koperasi) ───────────────────────────────

export async function paySimpananWajib(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.paySimpananWajib(req.user.id, req.body, (req.file as any)?.path);
    return created(res, result, "Simpanan wajib dikirim");
  } catch (e: any) { handle(e, res, next); }
}

export async function payMember(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.payMember(req.user.id, req.body, (req.file as any)?.path);
    return created(res, result, "Tagihan simpanan dikirim");
  } catch (e: any) { handle(e, res, next); }
}

export async function accSimpanan(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.accSimpanan(req.body.id);
    return ok(res, result, "Simpanan dikonfirmasi");
  } catch (e: any) { handle(e, res, next); }
}

export async function getMySimpanan(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await topupService.getSimpananByUserId(req.user.id, req.query as Record<string, unknown>);
    return ok(res, data, "Success", meta);
  } catch (e: any) { handle(e, res, next); }
}

// ── Admin queries ─────────────────────────────────────────────────────────────

export async function getAllTopup(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.getAllTopupFromWalletService(req.query.search as string);
    return ok(res, result);
  } catch (e: any) { handle(e, res, next); }
}

export async function getTopupByUser(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.getTopupByUserIdFromWalletService(req.params.userId);
    return ok(res, result);
  } catch (e: any) { handle(e, res, next); }
}

export async function getBagianPemilikPelaksana(req: Request, res: Response, next: NextFunction) {
  try {
    const { data, meta } = await topupService.getBagianPemilikPelaksana(req.query as Record<string, unknown>);
    return ok(res, data, "Success", meta);
  } catch (e: any) { handle(e, res, next); }
}

export async function getKasKoperasi(req: Request, res: Response, next: NextFunction) {
  try {
    const total = await topupService.getKasKoperasi();
    return ok(res, { total: total.toString() });
  } catch (e: any) { handle(e, res, next); }
}

export async function payBagianPemilikPelaksana(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await topupService.payBagianPemilikPelaksana({
      id: req.body.id,
      buktiBayarPath: (req.file as any)?.path,
    });
    return ok(res, result, "Pembayaran dikonfirmasi");
  } catch (e: any) { handle(e, res, next); }
}