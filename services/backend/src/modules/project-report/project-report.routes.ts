import { Router } from "express";
import * as controller from "./project-report.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { CreateProjectReportSchema } from "./project-report.service.js";

const router = Router();
router.use(validateToken);

// GET  /api/v1/project-report              — admin
router.get("/", adminOnly, controller.getAllProjectReports);

// GET  /api/v1/project-report/:id
router.get("/:id", controller.getProjectReportById);

// GET  /api/v1/project-report/project/:projectId?jenis=UNTUNG|RUGI
router.get("/project/:projectId", controller.getProjectReportsByProjectId);

// POST /api/v1/project-report              — admin
router.post("/", adminOnly, validate(CreateProjectReportSchema), controller.createProjectReport);

export default router;
