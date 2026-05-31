import { Router } from "express";
import * as controller from "./chart-project.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { AddChartProjectSchema } from "./chart-project.service.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/chart-project/me          — monthly chart untuk investor
router.get("/me", controller.getMyMonthlyChart);

// GET /api/v1/chart-project/:projectId  — detail chart profit project
router.get("/:projectId", controller.getChartProjectById);

// POST /api/v1/chart-project            — admin: input data profit
router.post("/", adminOnly, validate(AddChartProjectSchema), controller.addChartProject);

export default router;
