import { Response } from "express";

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function ok<T>(res: Response, data: T, message = "Success", meta?: PaginationMeta) {
  return res.status(200).json({ success: true, message, data, ...(meta ? { meta } : {}) });
}

export function created<T>(res: Response, data: T, message = "Created") {
  return res.status(201).json({ success: true, message, data });
}

export function badRequest(res: Response, message = "Bad Request") {
  return res.status(400).json({ success: false, message });
}

export function unauthorized(res: Response, message = "Unauthorized") {
  return res.status(401).json({ success: false, message });
}

export function forbidden(res: Response, message = "Forbidden") {
  return res.status(403).json({ success: false, message });
}

export function notFound(res: Response, message = "Not Found") {
  return res.status(404).json({ success: false, message });
}

export function conflict(res: Response, message = "Conflict") {
  return res.status(409).json({ success: false, message });
}

export function serverError(res: Response, message = "Internal Server Error") {
  return res.status(500).json({ success: false, message });
}

/** Pagination helper — parse query params */
export function parsePagination(query: Record<string, unknown>) {
  const page = Math.max(1, parseInt(String(query.page || "1")));
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || "20"))));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

export function buildMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
