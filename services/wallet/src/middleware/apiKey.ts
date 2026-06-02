import type { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";
import { fail } from "../shared/response.js";

/**
 * Validasi x-api-key header.
 * Backend koperasi harus mengirim header ini di setiap request.
 */
export function requireApiKey(req: Request, res: Response, next: NextFunction) {
  const key = req.headers["x-api-key"];

  if (!key) {
    fail(res, "API key diperlukan", 401);
    return;
  }

  if (key !== env.apiKey) {
    fail(res, "API key tidak valid", 403);
    return;
  }

  next();
}
