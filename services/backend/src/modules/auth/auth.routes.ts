import { Router } from "express";
import * as authController from "./auth.controller.js";
import { validate } from "../../middlewares/validate.js";
import { validateToken } from "../../middlewares/auth.js";
import { uploadKYC } from "../../middlewares/upload.js";
import { RegisterSchema, LoginSchema, VerifyOtpSchema, ResendOtpSchema } from "./auth.validation.js";
import rateLimit from "express-rate-limit";

const router = Router();

// HIGH-001: rate limit login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/v1/auth/register
router.post("/register", uploadKYC, validate(RegisterSchema), authController.register);

// POST /api/v1/auth/verify-otp
router.post("/verify-otp", validate(VerifyOtpSchema), authController.verifyOtp);

// POST /api/v1/auth/resend-otp
router.post("/resend-otp", validate(ResendOtpSchema), authController.resendOtp);

// POST /api/v1/auth/login
router.post("/login", loginLimiter, validate(LoginSchema), authController.login);

// POST /api/v1/auth/logout
router.post("/logout", validateToken, authController.logout);

export default router;
