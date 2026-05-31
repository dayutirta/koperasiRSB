import { Router } from "express";
import * as controller from "./history-token.controller.js";
import { validateToken } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/history-token/:projectId — riwayat token user di project tertentu
router.get("/:projectId", controller.getHistoryToken);

export default router;
