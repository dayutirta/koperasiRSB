import { Router } from "express";
import { vaController } from "./va.controller.js";

const router = Router();

// Webhook dari BRI — tidak butuh x-api-key, verifikasi via X-SIGNATURE BRI
router.post("/payment-notify", vaController.paymentNotify.bind(vaController));
router.get("/payment-notify/health", vaController.health.bind(vaController));

export default router;