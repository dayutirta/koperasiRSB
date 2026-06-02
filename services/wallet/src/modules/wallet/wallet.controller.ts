import type { Request, Response } from "express";
import { walletService, WalletService } from "./wallet.service.js";
import { createWalletSchema, updateWalletSchema } from "./wallet.validation.js";
import { ok, created, fail } from "../../shared/response.js";

export class WalletController {
  // GET /wallet/user/:userId
  async getByUserId(req: Request, res: Response) {
    try {
      const wallet = await walletService.getByUserId(req.params.userId);
      if (!wallet) {
        fail(res, "Wallet tidak ditemukan", 404);
        return;
      }
      ok(res, WalletService.serialize(wallet));
    } catch (err) {
      fail(res, "Gagal mengambil data wallet", 500, err);
    }
  }

  // GET /wallet/:walletId
  async getById(req: Request, res: Response) {
    try {
      const wallet = await walletService.getById(req.params.walletId);
      if (!wallet) {
        fail(res, "Wallet tidak ditemukan", 404);
        return;
      }
      ok(res, WalletService.serialize(wallet));
    } catch (err) {
      fail(res, "Gagal mengambil data wallet", 500, err);
    }
  }

  // POST /wallet/create
  async create(req: Request, res: Response) {
    try {
      const parsed = createWalletSchema.safeParse(req.body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const wallet = await walletService.create(parsed.data);
      created(res, WalletService.serialize(wallet), "Wallet berhasil dibuat");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat wallet";
      fail(res, msg, 400, err);
    }
  }

  // PUT /wallet/:walletId
  async update(req: Request, res: Response) {
    try {
      const parsed = updateWalletSchema.safeParse(req.body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const wallet = await walletService.update(req.params.walletId, parsed.data);
      ok(res, WalletService.serialize(wallet), "Wallet berhasil diupdate");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal update wallet";
      fail(res, msg, 400, err);
    }
  }
}

export const walletController = new WalletController();
