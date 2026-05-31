import { Router } from "express";
import * as controller from "./history-project-wallet.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { CreateHistoryProjectWalletSchema } from "./history-project-wallet.service.js";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadBukti = multer({
  storage: multer.diskStorage({
    destination: (_, __, cb) => cb(null, path.join(__dirname, "../../../../assets/uploads/bukti_transfer")),
    filename: (_, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
}).single("bukti_transfer");

const router = Router();
router.use(validateToken);

// GET  /api/v1/history-project-wallet/:projectWalletId
router.get("/:projectWalletId", controller.getHistoryByProjectWalletId);

// POST /api/v1/history-project-wallet — admin only (catat pengeluaran project)
router.post("/", adminOnly, uploadBukti, validate(CreateHistoryProjectWalletSchema), controller.createHistory);

export default router;
