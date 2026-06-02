import { Router } from "express";
import { walletController } from "./wallet.controller.js";

const router = Router();

// Urutan route penting — /user/:userId sebelum /:walletId
router.get("/user/:userId", walletController.getByUserId.bind(walletController));
router.post("/create", walletController.create.bind(walletController));
router.get("/:walletId", walletController.getById.bind(walletController));
router.put("/:walletId", walletController.update.bind(walletController));

export default router;
