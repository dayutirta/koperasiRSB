import { Router } from "express";
import * as controller from "./mutation.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { uploadLaporan } from "../../middlewares/upload.js";
import { CreateMutationSchema } from "./mutation.service.js";

const router = Router();
router.use(validateToken);

// GET  /api/v1/mutation               — admin: semua mutasi
router.get("/", adminOnly, controller.getAllMutations);

// GET  /api/v1/mutation/:id           — detail mutasi
router.get("/:id", controller.getMutationById);

// GET  /api/v1/mutation/project/:projectId
router.get("/project/:projectId", controller.getMutationsByProject);

// POST /api/v1/mutation               — admin: input laporan mutasi
router.post(
  "/",
  adminOnly,
  uploadLaporan,
  validate(CreateMutationSchema),
  controller.createMutation
);

export default router;
