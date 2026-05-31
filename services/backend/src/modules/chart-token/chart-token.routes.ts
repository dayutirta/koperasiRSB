import { Router } from "express";
import * as controller from "./chart-token.controller.js";
import { validateToken } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/chart-token/me                     — monthly chart semua project
router.get("/me", controller.getMyMonthlyChart);

// GET /api/v1/chart-token/:projectId             — semua chart token di project
router.get("/:projectId", controller.getChartByProject);

// GET /api/v1/chart-token/:projectId/latest      — chart token terbaru
router.get("/:projectId/latest", controller.getLatestChart);

export default router;
