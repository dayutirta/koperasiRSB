import { Router } from "express";
import * as controller from "./agreement-letter.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { CreateAgreementLetterSchema } from "./agreement-letter.service.js";

const router = Router();
router.use(validateToken);

// POST /api/v1/agreement-letter            — pemilik project TTD kontrak
router.post("/", validate(CreateAgreementLetterSchema), controller.createAgreementLetter);

// GET  /api/v1/agreement-letter            — admin: semua surat perjanjian
router.get("/", adminOnly, controller.getAllAgreementLetters);

// GET  /api/v1/agreement-letter/:projectId — detail per project
router.get("/:projectId", controller.getAgreementByProjectId);

export default router;
