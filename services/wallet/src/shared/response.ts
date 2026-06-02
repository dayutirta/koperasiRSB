import type { Response } from "express";

export function ok(res: Response, data: unknown, message = "Berhasil", status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
}

export function created(res: Response, data: unknown, message = "Berhasil dibuat") {
  return ok(res, data, message, 201);
}

export function fail(
  res: Response,
  message = "Terjadi kesalahan",
  status = 500,
  detail?: unknown
) {
  const body: Record<string, unknown> = {
    success: false,
    message,
    timestamp: new Date().toISOString(),
  };
  if (detail && process.env.NODE_ENV !== "production") {
    body.debug = detail;
  }
  return res.status(status).json(body);
}

/** Parse pagination query params */
export function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, parseInt(String(query.page ?? "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit ?? "20"), 10)));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

export function buildMeta(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    total_pages: Math.ceil(total / limit),
  };
}
