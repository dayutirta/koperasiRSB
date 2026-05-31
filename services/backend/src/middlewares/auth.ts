import { Request, Response, NextFunction } from "express";
import { verifyToken, isBlacklisted } from "../shared/jwt.js";
import { db } from "../config/database.js";
import { UserTable } from "../db/schema.js";
import { eq, isNull } from "drizzle-orm";
import { unauthorized, forbidden } from "../shared/response.js";

declare global {
  namespace Express {
    interface Request {
      user: {
        id: string;
        role: string;
        status: string;
      };
    }
  }
}

export async function validateToken(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return unauthorized(res, "JWT Token not found");

    // CRIT-005: cek blacklist di Redis
    if (await isBlacklisted(token)) {
      return unauthorized(res, "Token has been invalidated");
    }

    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch {
    return unauthorized(res, "Invalid or expired token");
  }
}

export async function adminOnly(req: Request, res: Response, next: NextFunction) {
  try {
    // HIGH-010: cek role dari DB, bukan JWT payload
    const [user] = await db
      .select({ role: UserTable.role })
      .from(UserTable)
      .where(eq(UserTable.id, req.user.id))
      .limit(1);

    if (!user || user.role !== "ADMIN") return forbidden(res);
    next();
  } catch {
    return forbidden(res);
  }
}

export async function platinumOnly(req: Request, res: Response, next: NextFunction) {
  try {
    // HIGH-010: cek role dari DB
    const [user] = await db
      .select({ role: UserTable.role })
      .from(UserTable)
      .where(eq(UserTable.id, req.user.id))
      .limit(1);

    if (!user || (user.role !== "PLATINUM" && user.role !== "ADMIN")) {
      return forbidden(res);
    }
    next();
  } catch {
    return forbidden(res);
  }
}

export async function selfOrAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const targetId = req.params.id;
    if (req.user.id === targetId) return next();

    const [user] = await db
      .select({ role: UserTable.role })
      .from(UserTable)
      .where(eq(UserTable.id, req.user.id))
      .limit(1);

    if (user?.role === "ADMIN") return next();
    return forbidden(res);
  } catch {
    return forbidden(res);
  }
}
