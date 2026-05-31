import { Router } from "express";
import * as controller from "./reporting.controller.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/reporting/dashboard              — admin: statistik keseluruhan (cached 2 menit)
router.get("/dashboard", adminOnly, controller.getDashboard);

// GET /api/v1/reporting/project/:projectId     — admin: ringkasan per project
router.get("/project/:projectId", adminOnly, controller.getProjectSummary);

// GET /api/v1/reporting/me                     — user: ringkasan wallet + token
router.get("/me", controller.getMyWalletSummary);

export default router;
