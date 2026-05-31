import { Router } from "express";
import * as walletController from "./wallet.controller.js";
import { validateToken } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// Saldo dari Wallet Service (BRI SNAP BI)
router.get("/saldo", walletController.getMySaldo);
router.get("/statement", walletController.getMyStatement);

// Simpanan wajib/pokok dari DB lokal koperasi
router.get("/simpanan", walletController.getMySimpananWallets);

export default router;