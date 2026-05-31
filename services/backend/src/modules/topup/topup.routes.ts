import { Router } from "express";
import * as topupController from "./topup.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";
import { uploadBuktiPembayaran } from "../../middlewares/upload.js";
import { TopupSaldoSchema, WithdrawSchema, AccTopupSchema, PayBagianSchema } from "./topup.service.js";

const router = Router();
router.use(validateToken);

// ── User — Saldo (via Wallet Service / BRI SNAP BI) ───────────────────────────
router.post("/saldo", uploadBuktiPembayaran, validate(TopupSaldoSchema), topupController.topupSaldo);
router.post("/withdraw", validate(WithdrawSchema), topupController.withdraw);

// ── User — Simpanan (DB lokal koperasi) ──────────────────────────────────────
router.post("/simpanan-wajib", uploadBuktiPembayaran, topupController.paySimpananWajib);
router.post("/member", uploadBuktiPembayaran, topupController.payMember);
router.get("/simpanan/me", topupController.getMySimpanan);

// ── Admin — Saldo ─────────────────────────────────────────────────────────────
router.get("/", adminOnly, topupController.getAllTopup);
router.get("/user/:userId", adminOnly, topupController.getTopupByUser);
router.get("/withdraw", adminOnly, topupController.getWithdrawList);
router.patch("/acc/:id", adminOnly, topupController.accTopupSaldo);
router.patch("/withdraw/acc/:id", adminOnly, uploadBuktiPembayaran, topupController.accWithdraw);

// ── Admin — Simpanan ──────────────────────────────────────────────────────────
router.patch("/acc-simpanan", adminOnly, topupController.accSimpanan);

// ── Admin — Kas & Bagian ──────────────────────────────────────────────────────
router.get("/kas-koperasi", adminOnly, topupController.getKasKoperasi);
router.get("/bagian-pemilik-pelaksana", adminOnly, topupController.getBagianPemilikPelaksana);
router.patch("/pay-bagian", adminOnly, uploadBuktiPembayaran, validate(PayBagianSchema), topupController.payBagianPemilikPelaksana);

export default router;