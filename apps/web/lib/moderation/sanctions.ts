import "server-only";

import { and, db, desc, eq, isNull, or, schema, sql } from "@serialanime/db";
import { enforcementFromSanctions, isSanctionType, type EnforcementState, type SanctionRecord, type SanctionType } from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";
import { createNotification } from "@/lib/community/social";
import { SANCTION_LABELS } from "@serialanime/shared";

async function fetchActiveSanctionRecords(userId: string): Promise<SanctionRecord[]> {
  const rows = await db
    .select({ type: schema.userSanction.type, issuedAt: schema.userSanction.issuedAt, expiresAt: schema.userSanction.expiresAt, revokedAt: schema.userSanction.revokedAt })
    .from(schema.userSanction)
    .where(and(eq(schema.userSanction.userId, userId), isNull(schema.userSanction.revokedAt), or(isNull(schema.userSanction.expiresAt), sql`${schema.userSanction.expiresAt} > now()`)));

  return rows.filter((row): row is typeof row & { type: SanctionType } => isSanctionType(row.type)).map((row) => ({
    type: row.type,
    issuedAt: row.issuedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
  }));
}

/** Kimlik doğrulamanın HER isteğinde çağrılır (bkz. `lib/auth/viewer.ts`) — hafif tutulmalı. */
export async function getEnforcementState(userId: string): Promise<EnforcementState> {
  return enforcementFromSanctions(await fetchActiveSanctionRecords(userId));
}

export interface SanctionView {
  id: number;
  type: SanctionType;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export async function listSanctionsForUser(userId: string): Promise<SanctionView[]> {
  const rows = await db.select().from(schema.userSanction).where(eq(schema.userSanction.userId, userId)).orderBy(desc(schema.userSanction.issuedAt));
  return rows.filter((row): row is typeof row & { type: SanctionType } => isSanctionType(row.type)).map((row) => ({
    id: row.id,
    type: row.type,
    reason: row.reason,
    issuedAt: row.issuedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
  }));
}

export async function issueSanction(params: { userId: string; type: SanctionType; reason: string; issuedBy: string; expiresAt: Date | null }): Promise<void> {
  await db.insert(schema.userSanction).values({
    userId: params.userId,
    type: params.type,
    reason: params.reason,
    issuedBy: params.issuedBy,
    expiresAt: params.expiresAt,
  });
  await writeAuditLog({
    actorId: params.issuedBy,
    action: "sanction.issue",
    targetType: "user",
    targetId: params.userId,
    metadata: { type: params.type, reason: params.reason, expiresAt: params.expiresAt?.toISOString() ?? null },
  });
  // Kullanıcıya gerekçe ve süre bilgisini taşıyan moderasyon bildirimi gönder.
  const expiry = params.expiresAt
    ? `Bitiş: ${params.expiresAt.toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short" })}`
    : "Süre: süresiz";
  const body = `${SANCTION_LABELS[params.type]} uygulandı. Gerekçe: ${params.reason.trim() || "Belirtilmedi"}. ${expiry}`;
  await createNotification({
    userId: params.userId,
    type: "moderation",
    actorId: params.issuedBy,
    targetType: "sanction",
    targetId: params.type,
    body,
    dedupeWindowMs: 0,
  }).catch(() => undefined);
}
