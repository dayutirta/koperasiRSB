import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { env } from "./config/env.js";
import { connectRedis } from "./config/redis.js";
import { initContracts } from "./config/blockchain.js";
import { startSock } from "./modules/notification/baileys/baileys.service.js";
import { setupSwagger } from "./swagger.js";

// ── FIX: BIGINT SERIALIZATION PATCH ──────────────────────────────────────────
// Tambahan ini agar Express bisa melakukan res.json() pada data bertipe BigInt
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};
// ─────────────────────────────────────────────────────────────────────────────

// ── Routes ────────────────────────────────────────────────────────────────────
import authRouter from "./modules/auth/auth.routes.js";
import userRouter from "./modules/user/user.routes.js";
import walletRouter from "./modules/wallet/wallet.routes.js";
import topupRouter from "./modules/topup/topup.routes.js";
import projectRouter from "./modules/project/project.routes.js";
import projectCategoryRouter from "./modules/project-category/project-category.routes.js";
import projectReportRouter from "./modules/project-report/project-report.routes.js";
import projectWalletRouter from "./modules/project-wallet/project-wallet.routes.js";
import mutationRouter from "./modules/mutation/mutation.routes.js";
import tokenRouter from "./modules/token/token.routes.js";
import transactionRouter from "./modules/transaction/transaction.routes.js";
import agreementLetterRouter from "./modules/agreement-letter/agreement-letter.routes.js";
import historyProjectRouter from "./modules/history-project/history-project.routes.js";
import historyProjectWalletRouter from "./modules/history-project-wallet/history-project-wallet.routes.js";
import historyTokenRouter from "./modules/history-token/history-token.routes.js";
import chartProjectRouter from "./modules/chart-project/chart-project.routes.js";
import chartTokenRouter from "./modules/chart-token/chart-token.routes.js";
import reportingRouter from "./modules/reporting/reporting.routes.js";
import notificationRouter from "./modules/notification/notification.routes.js";
import wilayahRouter from "./modules/wilayah/wilayah.routes.js";
import whatsappRouter from "./modules/notification/baileys/baileys.routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function bootstrap() {
  await connectRedis();
  await initContracts();

  startSock().catch((err) =>
    console.error("[Bootstrap] Baileys failed (akan retry otomatis):", err)
  );

  const app = express();

  // CRIT-006: CORS dibatasi ke origin spesifik
  app.use(cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }));

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use("/uploads", express.static(path.join(__dirname, "../assets/uploads")));
  app.use("/statis", express.static(path.join(__dirname, "../assets/statis")));

  // Swagger docs — hanya aktif di development
  if (env.NODE_ENV !== "production") {
    setupSwagger(app);
  }

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // ── API v1 ────────────────────────────────────────────────────────────────
  const api = express.Router();

  api.use("/auth", authRouter);
  api.use("/user", userRouter);
  api.use("/wallet", walletRouter);
  api.use("/topup", topupRouter);
  api.use("/project", projectRouter);
  api.use("/project-category", projectCategoryRouter);
  api.use("/project-report", projectReportRouter);
  api.use("/project-wallet", projectWalletRouter);
  api.use("/mutation", mutationRouter);
  api.use("/token", tokenRouter);
  api.use("/transaction", transactionRouter);
  api.use("/agreement-letter", agreementLetterRouter);
  api.use("/history-project", historyProjectRouter);
  api.use("/history-project-wallet", historyProjectWalletRouter);
  api.use("/history-token", historyTokenRouter);
  api.use("/chart-project", chartProjectRouter);
  api.use("/chart-token", chartTokenRouter);
  api.use("/reporting", reportingRouter);
  api.use("/notification", notificationRouter);
  api.use("/wilayah", wilayahRouter);
  api.use("/whatsapp", whatsappRouter);

  app.use("/api/v1", api);

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[Error]", err.message);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  });

  app.listen(env.PORT, () => {
    console.log(`[Server] Running on http://localhost:${env.PORT}`);
    console.log(`[Server] Docs: http://localhost:${env.PORT}/api/docs`);
  });
}

bootstrap().catch((err) => {
  console.error("[Bootstrap] Fatal:", err);
  process.exit(1);
});