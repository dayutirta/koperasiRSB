import { Request, Response } from "express";
import * as baileysService from "./baileys.service.js";
import { ok } from "../../../shared/response.js";
import qrcode from "qrcode";

export function getStatus(req: Request, res: Response) {
  const status = baileysService.getConnectionStatus();
  return ok(res, status, "WhatsApp connection status");
}

/** Tampilkan QR sebagai gambar PNG — buka di browser untuk scan */
export async function getQRImage(req: Request, res: Response) {
  const { qrCode, isConnected } = baileysService.getConnectionStatus();

  if (isConnected) {
    return res.send(`<html><body style="font-family:sans-serif;text-align:center;padding:40px">
      <h2 style="color:green">✅ WhatsApp Sudah Terhubung</h2>
      <p>Tidak perlu scan QR.</p>
    </body></html>`);
  }

  if (!qrCode) {
    return res.send(`<html><body style="font-family:sans-serif;text-align:center;padding:40px">
      <h2>⏳ QR Code Belum Siap</h2>
      <p>Tunggu beberapa detik lalu <a href="/api/v1/whatsapp/qr">refresh halaman ini</a>.</p>
      <script>setTimeout(()=>location.reload(), 3000)</script>
    </body></html>`);
  }

  // Generate QR sebagai data URL
  const qrDataUrl = await qrcode.toDataURL(qrCode, { width: 300, margin: 2 });

  return res.send(`<html><body style="font-family:sans-serif;text-align:center;padding:40px;background:#f5f5f5">
    <h2>📱 Scan QR Code WhatsApp</h2>
    <p>Buka WhatsApp → Linked Devices → Link a Device → Scan QR ini</p>
    <div style="background:white;display:inline-block;padding:20px;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,0.1)">
      <img src="${qrDataUrl}" alt="QR Code" style="display:block"/>
    </div>
    <p style="color:#888;margin-top:16px">QR refresh otomatis setiap 5 detik</p>
    <script>setTimeout(()=>location.reload(), 5000)</script>
  </body></html>`);
}

export async function resetConnection(req: Request, res: Response) {
  try {
    await baileysService.forceResetConnection();
    return ok(res, null, "Connection reset initiated");
  } catch (e: any) {
    return res.status(500).json({ success: false, message: e.message });
  }
}