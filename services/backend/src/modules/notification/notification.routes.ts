import { Router } from "express";
import * as notifController from "./notification.controller.js";
import { validateToken } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/notification/me  — riwayat aktivitas user
router.get("/me", notifController.getMyActivity);

export default router;
