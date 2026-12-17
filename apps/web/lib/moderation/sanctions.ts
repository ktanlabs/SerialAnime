import "server-only";

import { and, db, desc, eq, isNull, or, schema, sql } from "@serialanime/db";
import {
  appealMessageError,
  enforcementFromSanctions,
  isAppealableSanction,
  isSanctionActive,
  isSanctionAppealStatus,
  isSanctionType,
  type EnforcementState,
  type SanctionAppealStatus,
  type SanctionRecord,
  type SanctionType,
} from "@serialanime/shared";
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
  active: boolean;
  appealStatus: SanctionAppealStatus | null;
  appealMessage: string | null;
  appealSubmittedAt: string | null;
  appealReviewedAt: string | null;
  appealReviewNote: string | null;
}

export async function listSanctionsForUser(userId: string): Promise<SanctionView[]> {
  const rows = await db.select().from(schema.userSanction).where(eq(schema.userSanction.userId, userId)).orderBy(desc(schema.userSanction.issuedAt));
  return rows.filter((row): row is typeof row & { type: SanctionType } => isSanctionType(row.type)).map((row) => {
    const record: SanctionRecord = {
      type: row.type,
      issuedAt: row.issuedAt.toISOString(),
      expiresAt: row.expiresAt?.toISOString() ?? null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
    };
    return {
      id: row.id,
      type: row.type,
      reason: row.reason,
      issuedAt: record.issuedAt,
      expiresAt: record.expiresAt,
      revokedAt: record.revokedAt,
      active: isSanctionActive(record),
      appealStatus: isSanctionAppealStatus(row.appealStatus) ? row.appealStatus : null,
      appealMessage: row.appealMessage,
      appealSubmittedAt: row.appealSubmittedAt?.toISOString() ?? null,
      appealReviewedAt: row.appealReviewedAt?.toISOString() ?? null,
      appealReviewNote: row.appealReviewNote,
    };
  });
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

export type AppealSubmitResult =
  | { ok: true }
  | { ok: false; error: "invalid_message" | "not_found" | "not_appealable" | "already_appealed" | "not_active" };

/**
 * Banlı kullanıcının kendi yaptırımına itiraz etmesi. Oturum geçerli olduğu hâlde banlı
 * kullanıcı `sessionUserFromHeaders` üzerinden `null` döner; bu yüzden çağıran uç nokta
 * oturumu doğrudan okur ve yalnızca sahiplik + durum kontrolünü burada yapar.
 */
export async function submitSanctionAppeal(params: { userId: string; sanctionId: number; message: string }): Promise<AppealSubmitResult> {
  if (appealMessageError(params.message) !== null) return { ok: false, error: "invalid_message" };

  const [row] = await db
    .select()
    .from(schema.userSanction)
    .where(and(eq(schema.userSanction.id, params.sanctionId), eq(schema.userSanction.userId, params.userId)))
    .limit(1);
  if (!row || !isSanctionType(row.type)) return { ok: false, error: "not_found" };
  if (!isAppealableSanction(row.type)) return { ok: false, error: "not_appealable" };

  const active = isSanctionActive({
    type: row.type,
    issuedAt: row.issuedAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
    revokedAt: row.revokedAt?.toISOString() ?? null,
  });
  if (!active) return { ok: false, error: "not_active" };
  if (row.appealStatus === "pending" || row.appealStatus === "approved") return { ok: false, error: "already_appealed" };

  const message = params.message.trim();
  await db
    .update(schema.userSanction)
    .set({
      appealStatus: "pending",
      appealMessage: message,
      appealSubmittedAt: new Date(),
      appealReviewedAt: null,
      appealReviewedBy: null,
      appealReviewNote: null,
    })
    .where(eq(schema.userSanction.id, row.id));

  await writeAuditLog({
    actorId: params.userId,
    action: "sanction.appeal",
    targetType: "user",
    targetId: params.userId,
    metadata: { sanctionId: row.id, type: row.type },
  }).catch(() => undefined);

  return { ok: true };
}

export type AppealReviewResult = { ok: true } | { ok: false; error: "not_found" | "no_pending_appeal" | "invalid_decision" };

/** Yönetici itirazı karara bağlar. Kabul edilirse yaptırım kaldırılır (ban anında açılır). */
export async function reviewSanctionAppeal(params: {
  sanctionId: number;
  reviewerId: string;
  decision: "approve" | "reject";
  note?: string | null;
}): Promise<AppealReviewResult> {
  if (params.decision !== "approve" && params.decision !== "reject") return { ok: false, error: "invalid_decision" };

  const [row] = await db.select().from(schema.userSanction).where(eq(schema.userSanction.id, params.sanctionId)).limit(1);
  if (!row || !isSanctionType(row.type)) return { ok: false, error: "not_found" };
  if (row.appealStatus !== "pending") return { ok: false, error: "no_pending_appeal" };

  const now = new Date();
  const note = params.note?.trim() ? params.note.trim().slice(0, 1000) : null;
  const approved = params.decision === "approve";

  await db
    .update(schema.userSanction)
    .set({
      appealStatus: approved ? "approved" : "rejected",
      appealReviewedAt: now,
      appealReviewedBy: params.reviewerId,
      appealReviewNote: note,
      ...(approved ? { revokedAt: now, revokedBy: params.reviewerId } : {}),
    })
    .where(eq(schema.userSanction.id, row.id));

  await writeAuditLog({
    actorId: params.reviewerId,
    action: approved ? "sanction.appeal.approve" : "sanction.appeal.reject",
    targetType: "user",
    targetId: row.userId,
    metadata: { sanctionId: row.id, type: row.type, note },
  }).catch(() => undefined);

  const body = approved
    ? `İtirazın kabul edildi; ${SANCTION_LABELS[row.type]} kaldırıldı.${note ? ` Not: ${note}` : ""}`
    : `İtirazın reddedildi.${note ? ` Gerekçe: ${note}` : ""}`;
  await createNotification({
    userId: row.userId,
    type: "moderation",
    actorId: params.reviewerId,
    targetType: "sanction",
    targetId: "appeal",
    body,
    dedupeWindowMs: 0,
  }).catch(() => undefined);

  return { ok: true };
}
