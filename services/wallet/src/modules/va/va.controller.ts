import type { Request, Response } from "express";
import { processVaPayment, verifyBriSignature, type BriVaPaymentNotif } from "./va.service.js";
import { env } from "../../config/env.js";

export class VaController {
  /**
   * POST /va/payment-notify
   * Endpoint webhook yang dipanggil BRI saat user bayar ke VA.
   * TIDAK pakai x-api-key middleware — diakses langsung oleh BRI.
   * Verifikasi via X-SIGNATURE dari BRI.
   */
  async paymentNotify(req: Request, res: Response) {
    // Cek VA_ENABLED flag
    if (!env.vaEnabled) {
      res.status(503).json({
        responseCode: "5001300",
        responseMessage: "Feature not enabled",
      });
      return;
    }

    const signature = req.headers["x-signature"] as string;
    const timestamp = req.headers["x-timestamp"] as string;

    // Verifikasi signature BRI
    if (signature && timestamp) {
      const rawBody = JSON.stringify(req.body);
      const valid = verifyBriSignature({ signature, timestamp, body: rawBody });

      if (!valid) {
        console.warn("[VA] Signature tidak valid dari BRI");
        res.status(401).json({
          responseCode: "4010000",
          responseMessage: "Unauthorized - signature tidak valid",
        });
        return;
      }
    } else if (!env.isSandbox) {
      // Di production, signature wajib ada
      res.status(401).json({
        responseCode: "4010000",
        responseMessage: "Unauthorized - signature diperlukan",
      });
      return;
    }

    const notif = req.body as BriVaPaymentNotif;

    // Validasi field wajib
    if (!notif.virtualAccountNo || !notif.trxId || !notif.paidAmount?.value) {
      res.status(400).json({
        responseCode: "4000001",
        responseMessage: "Bad Request - field tidak lengkap",
      });
      return;
    }

    try {
      const result = await processVaPayment(notif);

      // Response format sesuai standar BRI SNAP
      res.status(200).json({
        responseCode: "2002600",
        responseMessage: "Successful",
        virtualAccountData: {
          partnerServiceId: notif.partnerServiceId,
          customerNo: notif.customerNo,
          virtualAccountNo: notif.virtualAccountNo,
          virtualAccountName: notif.virtualAccountName,
          trxId: notif.trxId,
          paymentFlagReason: {
            indonesia: result.already_processed ? "Sudah diproses" : "Berhasil",
            english: result.already_processed ? "Already processed" : "Success",
          },
          paymentFlagStatus: result.already_processed ? "02" : "00",
          totalAmount: notif.totalAmount,
          paidAmount: notif.paidAmount,
          trxDateTime: notif.trxDateTime,
          referenceNo: notif.referenceNo,
          additionalInfo: notif.additionalInfo,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Internal error";
      console.error("[VA] Gagal proses pembayaran:", msg);

      // Kembalikan response error ke BRI — BRI akan retry
      res.status(500).json({
        responseCode: "5002600",
        responseMessage: msg,
      });
    }
  }

  /**
   * GET /va/payment-notify/health
   * BRI kadang ping endpoint ini untuk cek apakah webhook aktif.
   */
  async health(_req: Request, res: Response) {
    res.status(200).json({
      responseCode: "2002600",
      responseMessage: "Service Active",
      vaEnabled: env.vaEnabled,
    });
  }
}

export const vaController = new VaController();