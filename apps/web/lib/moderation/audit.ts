import "server-only";

import { db, desc, eq, schema } from "@serialanime/db";

/**
 * Denetim günlüğüne EKLER — bu modülde güncelleme ya da silme fonksiyonu YOKTUR ve
 * kasıtlı olarak eklenmeyecektir (starter prompt: "silinemez denetim günlüğü").
 */
export async function writeAuditLog(params: {
  actorId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await db.insert(schema.auditLogEntry).values({
    actorId: params.actorId,
    action: params.action,
    targetType: params.targetType ?? null,
    targetId: params.targetId ?? null,
    metadata: params.metadata ? JSON.stringify(params.metadata) : null,
  });
}

export interface AuditLogView {
  id: number;
  actorUsername: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: string | null;
  createdAt: string;
}

/** Yalnızca OKUMA — denetim günlüğünü değiştiren hiçbir fonksiyon yok ve eklenmeyecek. */
export async function listAuditLog(limit = 100): Promise<AuditLogView[]> {
  const rows = await db
    .select({
      id: schema.auditLogEntry.id,
      actorUsername: schema.user.username,
      action: schema.auditLogEntry.action,
      targetType: schema.auditLogEntry.targetType,
      targetId: schema.auditLogEntry.targetId,
      metadata: schema.auditLogEntry.metadata,
      createdAt: schema.auditLogEntry.createdAt,
    })
    .from(schema.auditLogEntry)
    .innerJoin(schema.user, eq(schema.auditLogEntry.actorId, schema.user.id))
    .orderBy(desc(schema.auditLogEntry.createdAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}
