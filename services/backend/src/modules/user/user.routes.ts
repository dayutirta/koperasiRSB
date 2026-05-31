import { Router } from "express";
import * as userController from "./user.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly, selfOrAdmin } from "../../middlewares/auth.js";
import {
  UpdateProfileSchema, UpdateUserStatusSchema, UpdateUserRoleSchema,
  ChangePasswordSchema, RejectUserSchema, UpgradePlatinumSchema, AccUpgradeSchema,
} from "./user.validation.js";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Upload handler — semua jenis file user dalam 1 multer instance
const uploadUser = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dirMap: Record<string, string> = {
        foto_profile: "foto_profile",
        foto_diri: "foto_diri",
        foto_ktp: "foto_ktp",
        signature: "tanda_tangan_admin",
        bukti_pembayaran: "bukti_pembayaran",
      };
      const sub = dirMap[file.fieldname] ?? "temp";
      cb(null, path.join(__dirname, "../../../../assets/uploads", sub));
    },
    filename: (_, file, cb) => cb(null, `${randomUUID()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = Router();
router.use(validateToken);

// ── Self endpoints ─────────────────────────────────────────────────────────────
// GET  /api/v1/user/me
router.get("/me", userController.getMe);

// PATCH /api/v1/user/me
router.patch(
  "/me",
  uploadUser.fields([
    { name: "foto_profile", maxCount: 1 },
    { name: "foto_diri", maxCount: 1 },
    { name: "foto_ktp", maxCount: 1 },
    { name: "signature", maxCount: 1 }, // admin only — ignored jika bukan admin
  ]),
  validate(UpdateProfileSchema),
  userController.updateProfile
);

// PATCH /api/v1/user/me/password
router.patch("/me/password", validate(ChangePasswordSchema), userController.changePassword);

// POST  /api/v1/user/upgrade-platinum — user ajukan upgrade
router.post(
  "/upgrade-platinum",
  uploadUser.single("bukti_pembayaran"),
  validate(UpgradePlatinumSchema),
  userController.upgradeToPlalinum
);

// ── Admin endpoints ────────────────────────────────────────────────────────────
// GET  /api/v1/user
router.get("/", adminOnly, userController.getAllUsers);

// GET  /api/v1/user/count
router.get("/count", adminOnly, userController.countUsers);

// GET  /api/v1/user/:id
router.get("/:id", selfOrAdmin, userController.getUserById);

// PATCH /api/v1/user/:id/status
router.patch("/:id/status", adminOnly, validate(UpdateUserStatusSchema), userController.updateStatus);

// PATCH /api/v1/user/:id/role
router.patch("/:id/role", adminOnly, validate(UpdateUserRoleSchema), userController.updateRole);

// PATCH /api/v1/user/:id/reject
router.patch("/:id/reject", adminOnly, validate(RejectUserSchema), userController.rejectUser);

// PATCH /api/v1/user/acc-upgrade — admin konfirmasi upgrade platinum
router.patch("/acc-upgrade", adminOnly, validate(AccUpgradeSchema), userController.accUpgrade);

// DELETE /api/v1/user/:id
router.delete("/:id", adminOnly, userController.deleteUser);

export default router;
