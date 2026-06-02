import { Router } from "express";
import { topupController } from "./topup.controller.js";
import { upload } from "../../middleware/upload.js";

const router = Router();

// ── Urutan route penting: specific path sebelum :id ─────────────────────────

// POST — buat topup (multipart: field + file bukti_pembayaran)
router.post(
  "/create",
  upload.single("bukti_pembayaran"),
  topupController.create.bind(topupController)
);

// POST — debit saldo (service-to-service, no file)
router.post("/debit", topupController.debit.bind(topupController));

// POST — refund saldo (service-to-service, no file)
router.post("/refund", topupController.refund.bind(topupController));

// POST — buat request withdraw
router.post("/withdraw", topupController.createWithdraw.bind(topupController));

// PUT — konfirmasi topup
router.put("/acc/:id", topupController.confirmTopup.bind(topupController));

// PUT — konfirmasi withdraw (multipart: field + optional bukti_transfer admin)
router.put(
  "/withdraw/:id",
  upload.single("bukti_transfer"),
  topupController.confirmWithdraw.bind(topupController)
);

// GET — semua topup (admin)
router.get("/", topupController.list.bind(topupController));

// GET — daftar penarikan pending (admin) — SEBELUM /user/:userId dan /:id
router.get("/withdraw", topupController.listWithdrawPending.bind(topupController));

// GET — topup by userId
router.get("/user/:userId", topupController.listByUser.bind(topupController));

// GET — detail by id
router.get("/:id", topupController.getById.bind(topupController));

export default router;
