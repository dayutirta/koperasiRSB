import type { Request, Response } from "express";
import { topupService } from "./topup.service.js";
import {
  createTopupSchema,
  confirmTopupSchema,
  withdrawSchema,
  confirmWithdrawSchema,
  debitSchema,
  refundSchema,
  topupListQuerySchema,
} from "./topup.validation.js";
import { ok, created, fail } from "../../shared/response.js";

export class TopupController {
  // POST /topup/create — buat request topup (multipart form + bukti bayar)
  async create(req: Request, res: Response) {
    try {
      const body = {
        ...req.body,
        nominal: Number(req.body.nominal),
      };

      const parsed = createTopupSchema.safeParse(body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }

      const buktiBayarPath = (req.file as Express.Multer.File | undefined)?.path;
      const result = await topupService.createTopup(parsed.data, buktiBayarPath);
      created(res, result, "Request topup berhasil dibuat");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat topup";
      fail(res, msg, 400, err);
    }
  }

  // PUT /topup/acc/:id — konfirmasi topup (admin)
  async confirmTopup(req: Request, res: Response) {
    try {
      const parsed = confirmTopupSchema.safeParse(req.body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }

      const result = await topupService.confirmTopup(
        req.params.id,
        parsed.data.keterangan
      );
      ok(res, result, "Topup berhasil dikonfirmasi");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal konfirmasi topup";
      fail(res, msg, 400, err);
    }
  }

  // POST /topup/withdraw — request penarikan saldo
  async createWithdraw(req: Request, res: Response) {
    try {
      const body = { ...req.body, nominal: Number(req.body.nominal) };
      const parsed = withdrawSchema.safeParse(body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }

      const result = await topupService.createWithdraw(parsed.data);
      created(res, result, "Request penarikan berhasil dibuat");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal membuat request penarikan";
      fail(res, msg, 400, err);
    }
  }

  // PUT /topup/withdraw/:id — konfirmasi penarikan (admin)
  async confirmWithdraw(req: Request, res: Response) {
    try {
      const parsed = confirmWithdrawSchema.safeParse(req.body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }

      const buktiBayarPath = (req.file as Express.Multer.File | undefined)?.path;
      const result = await topupService.confirmWithdraw(
        req.params.id,
        buktiBayarPath,
        parsed.data.keterangan
      );
      ok(res, result, "Penarikan berhasil dikonfirmasi");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal konfirmasi penarikan";
      fail(res, msg, 400, err);
    }
  }

  // GET /topup — semua topup (admin)
  async list(req: Request, res: Response) {
    try {
      const parsed = topupListQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const result = await topupService.list(parsed.data);
      ok(res, result);
    } catch (err) {
      fail(res, "Gagal mengambil data topup", 500, err);
    }
  }

  // GET /topup/user/:userId — topup milik user
  async listByUser(req: Request, res: Response) {
    try {
      const parsed = topupListQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const result = await topupService.listByUserId(req.params.userId, parsed.data);
      ok(res, result);
    } catch (err) {
      fail(res, "Gagal mengambil data topup user", 500, err);
    }
  }

  // GET /topup/withdraw — daftar penarikan pending
  async listWithdrawPending(req: Request, res: Response) {
    try {
      const parsed = topupListQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const result = await topupService.listWithdrawPending(parsed.data);
      ok(res, result);
    } catch (err) {
      fail(res, "Gagal mengambil data penarikan", 500, err);
    }
  }

  // GET /topup/:id — detail topup
  async getById(req: Request, res: Response) {
    try {
      const topup = await topupService.getById(req.params.id);
      if (!topup) {
        fail(res, "Data topup tidak ditemukan", 404);
        return;
      }
      ok(res, topup);
    } catch (err) {
      fail(res, "Gagal mengambil detail topup", 500, err);
    }
  }

  // POST /topup/debit — debit saldo (dipanggil saat beli token)
  async debit(req: Request, res: Response) {
    try {
      const body = { ...req.body, nominal: Number(req.body.nominal) };
      const parsed = debitSchema.safeParse(body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const result = await topupService.debit(parsed.data);
      ok(res, result, "Debit saldo berhasil");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal debit saldo";
      fail(res, msg, 400, err);
    }
  }

  // POST /topup/refund — refund saldo (compensating transaction)
  async refund(req: Request, res: Response) {
    try {
      const body = { ...req.body, nominal: Number(req.body.nominal) };
      const parsed = refundSchema.safeParse(body);
      if (!parsed.success) {
        fail(res, parsed.error.errors[0].message, 400);
        return;
      }
      const result = await topupService.refund(parsed.data);
      ok(res, result, "Refund saldo berhasil");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal refund saldo";
      fail(res, msg, 400, err);
    }
  }
}

export const topupController = new TopupController();
