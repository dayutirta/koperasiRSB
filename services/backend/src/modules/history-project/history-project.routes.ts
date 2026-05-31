import { Router } from "express";
import * as controller from "./history-project.controller.js";
import { validateToken } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/history-project/:projectId
router.get("/:projectId", controller.getHistoryByProjectId);

export default router;
