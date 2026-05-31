import { Router } from "express";
import * as projectController from "./project.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly, platinumOnly } from "../../middlewares/auth.js";
import {
  CreateProjectSchema, UpdateProjectSchema,
  ApproveProjectSchema, ReviewProjectSchema, PublishProjectSchema,
} from "./project.validation.js";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const uploadProject = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const map: Record<string, string> = {
        brosur_produk: "brosur_produk",
        dokumen_proyeksi: "dokumen_proyeksi",
        dokumen_prospektus: "dokumen_prospektus",
        dokumen_pendukung: "dokumen_pendukung",
      };
      const sub = map[file.fieldname] ?? "temp";
      cb(null, path.join(__dirname, "../../../../assets/uploads", sub));
    },
    filename: (_, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
}).fields([
  { name: "brosur_produk", maxCount: 1 },
  { name: "dokumen_proyeksi", maxCount: 1 },
  { name: "dokumen_prospektus", maxCount: 1 },
  { name: "dokumen_pendukung", maxCount: 10 },
]);

const router = Router();
router.use(validateToken);

// ── Public read ───────────────────────────────────────────────────────────────
router.get("/", projectController.getAllProjects);
router.get("/me", projectController.getMyProjects);
router.get("/:id", projectController.getProjectById);
router.get("/:id/revise", projectController.getReviseKeterangan);
router.get("/:id/investors", projectController.getUsersWithToken);
router.get("/:id/prospektus", projectController.getDokumenProspektus);
router.get("/:id/total-profit", projectController.getTotalProfit);

// ── User actions ──────────────────────────────────────────────────────────────
router.post("/", platinumOnly, uploadProject, validate(CreateProjectSchema), projectController.createProject);
router.put("/", platinumOnly, uploadProject, validate(UpdateProjectSchema), projectController.updateProject);

// ── Admin actions ─────────────────────────────────────────────────────────────
router.patch("/:id/review", adminOnly, validate(ReviewProjectSchema), projectController.reviewProject);
router.patch("/:id/approve", adminOnly, validate(ApproveProjectSchema), projectController.approveProject);
router.patch("/:id/publish", adminOnly, uploadProject, validate(PublishProjectSchema), projectController.publishProject);
router.patch("/:id/complete", adminOnly, projectController.completeProject);
router.patch("/:id/share-profit", adminOnly, projectController.shareProfit);
router.delete("/:id", adminOnly, projectController.deleteProject);

export default router;
