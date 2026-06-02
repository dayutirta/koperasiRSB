import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { env } from "./config/env.js";
import { requireApiKey } from "./middleware/apiKey.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { setupSwagger } from "./swagger.js";
import walletRoutes from "./modules/wallet/wallet.routes.js";
import topupRoutes from "./modules/topup/topup.routes.js";
import vaRoutes from "./modules/va/va.routes.js";
import { redis } from "./config/redis.js";
import { pool } from "./config/database.js";

const app = express();

// ── CORS ─────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: env.cors.origins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "x-api-key", "Authorization"],
  })
);

// ── Body Parsers ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static — serve file upload ────────────────────────────────────────────────
app.use("/files", express.static(path.resolve(env.upload.dir)));

// ── Public routes (tidak butuh x-api-key) ────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "wallet-service",
    timestamp: new Date().toISOString(),
  });
});

// Swagger UI — public, tidak butuh x-api-key
setupSwagger(app);

// VA webhook — public, diakses BRI langsung, verifikasi via X-SIGNATURE
app.use("/va", vaRoutes);

// ── API Key Middleware (semua route di bawah ini butuh x-api-key) ─────────────
app.use(requireApiKey);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/wallet", walletRoutes);
app.use("/topup", topupRoutes);

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan",
    timestamp: new Date().toISOString(),
  });
});

// ── Error Handler ─────────────────────────────────────────────────────────────
app.use(errorHandler);

// ── Start ─────────────────────────────────────────────────────────────────────
async function bootstrap() {
  try {
    // Test DB
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    console.log("[DB] PostgreSQL terhubung");
  } catch (err) {
    console.error("[DB] Gagal terhubung ke PostgreSQL:", err);
    process.exit(1);
  }

  // Connect Redis (non-fatal)
  try {
    await redis.connect();
  } catch {
    console.warn("[Redis] Tidak dapat terhubung — idempotency via DB fallback");
  }

  app.listen(env.port, () => {
    console.log(`\n🚀 Wallet Service berjalan di port ${env.port}`);
    console.log(`   Mode   : ${env.isSandbox ? "SANDBOX (dummy BRI fallback aktif)" : "PRODUCTION"}`);
    console.log(`   DB     : ${env.db.url.replace(/:[^:@]+@/, ":***@")}`);
    console.log(`   Health : http://localhost:${env.port}/health`);
    console.log(`   Docs   : http://localhost:${env.port}/docs\n`);
  });
}

bootstrap();