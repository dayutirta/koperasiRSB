import { Request, Response, NextFunction } from "express";
import * as walletService from "./wallet.service.js";
import { ok } from "../../shared/response.js";

const handle = (e: any, res: Response, next: NextFunction) => {
  if (e.statusCode) return res.status(e.statusCode).json({ success: false, message: e.message });
  next(e);
};

/** Saldo wallet dari Wallet Service (BRI SNAP BI) */
export async function getMySaldo(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await walletService.getWalletSaldoByUserId(req.user.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

/** Bank statement dari Wallet Service */
export async function getMyStatement(req: Request, res: Response, next: NextFunction) {
  try {
    const { start_date, end_date } = req.query as Record<string, string>;
    const data = await walletService.getBankStatement(req.user.id, start_date, end_date);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}

/** Wallet simpanan wajib/pokok dari DB lokal koperasi */
export async function getMySimpananWallets(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await walletService.getAllWalletLokalByUserId(req.user.id);
    return ok(res, data);
  } catch (e: any) { handle(e, res, next); }
}