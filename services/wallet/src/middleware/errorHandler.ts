import type { Request, Response, NextFunction } from "express";
import { fail } from "../shared/response.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error("[ERROR]", err);

  if (err instanceof Error) {
    if (err.message.includes("Tipe file tidak didukung")) {
      fail(res, err.message, 400);
      return;
    }
    if ((err as NodeJS.ErrnoException).code === "LIMIT_FILE_SIZE") {
      fail(res, "Ukuran file maksimal 5 MB", 400);
      return;
    }
  }

  const message =
    err instanceof Error ? err.message : "Terjadi kesalahan internal";
  fail(res, message, 500, err);
}
