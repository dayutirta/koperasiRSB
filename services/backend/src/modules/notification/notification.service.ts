import { db } from "../../config/database.js";
import { AuditLogTable } from "../../db/schema.js";
import { eq, desc } from "drizzle-orm";
import { parsePagination, buildMeta } from "../../shared/response.js";

/** Riwayat aktivitas user — reuse AuditLog sebagai activity feed */
export async function getUserActivity(userId: string, query: Record<string, unknown>) {
  const { page, limit, offset } = parsePagination(query);

  const rows = await db
    .select()
    .from(AuditLogTable)
    .where(eq(AuditLogTable.id_user, userId))
    .limit(limit)
    .offset(offset)
    .orderBy(desc(AuditLogTable.created_at));

  return { data: rows, meta: buildMeta(page, limit, rows.length) };
}

/** Catat aksi ke audit log — dipanggil dari service lain */
export async function logAction(
  userId: string | null,
  action: string,
  entity?: string,
  entityId?: string,
  detail?: string,
  ipAddress?: string
) {
  await db.insert(AuditLogTable).values({
    id_user: userId ?? undefined,
    action,
    entity,
    entity_id: entityId,
    detail,
    ip_address: ipAddress,
  });
}
