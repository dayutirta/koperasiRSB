import { Router } from "express";
import * as controller from "./transaction.controller.js";
import { validateToken, adminOnly } from "../../middlewares/auth.js";

const router = Router();
router.use(validateToken);

// GET /api/v1/transaction           — admin: semua transaksi blockchain
router.get("/", adminOnly, controller.getAllTransactions);

// GET /api/v1/transaction/me        — transaksi milik user sendiri
router.get("/me", controller.getMyTransactions);

// GET /api/v1/transaction/:projectId — transaksi per project
router.get("/:projectId", controller.getTransactionsByProject);

export default router;
