import { Router } from "express";
import * as tokenController from "./token.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken } from "../../middlewares/auth.js";
import { BuyTokenSchema, ClaimDividenSchema } from "./token.service.js";

const router = Router();
router.use(validateToken);

// GET  /api/v1/token/me
router.get("/me", tokenController.getMyTokens);

// GET  /api/v1/token/funding/:projectId — progress funding (cached)
router.get("/funding/:projectId", tokenController.getProjectFundingProgress);

// POST /api/v1/token/buy
router.post("/buy", validate(BuyTokenSchema), tokenController.buyToken);

// POST /api/v1/token/claim-dividen
router.post("/claim-dividen", validate(ClaimDividenSchema), tokenController.claimDividen);

export default router;
