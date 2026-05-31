import { Router } from "express";
import * as baileysController from "./baileys.controller.js";
import { validateToken, adminOnly } from "../../../middlewares/auth.js";

const router = Router();

// GET /api/v1/whatsapp/qr — buka di browser untuk scan QR (admin)
// Tidak pakai validateToken supaya mudah diakses saat setup awal
router.get("/qr", baileysController.getQRImage);

// GET /api/v1/whatsapp/status
router.get("/status", validateToken, adminOnly, baileysController.getStatus);

// POST /api/v1/whatsapp/reset
router.post("/reset", validateToken, adminOnly, baileysController.resetConnection);

export default router;