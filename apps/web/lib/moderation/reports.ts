import "server-only";

import { and, count, db, desc, eq, schema, sql } from "@serialanime/db";
import {
  isReportReason,
  isReportTargetType,
  nextStatusFor,
  validateReportNote,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
  type ResolveAction,
} from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";

export type CreateReportResult = { ok: true } | { ok: false; error: "invalid_target" | "invalid_reason" | "invalid_note" | "rate_limited" };

const HOURLY_REPORT_LIMIT = 20;

export async function createReport(params: {
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: string;
  note: string;
}): Promise<CreateReportResult> {
  if (!isReportTargetType(params.targetType)) return { ok: false, error: "invalid_target" };
  if (!isReportReason(params.reason)) return { ok: false, error: "invalid_reason" };
  const note = validateReportNote(params.note);
  if (!note.ok) return { ok: false, error: "invalid_note" };

  const [hourly] = await db
    .select({ n: count() })
    .from(schema.report)
    .where(and(eq(schema.report.reporterId, params.reporterId), sql`${schema.report.createdAt} > now() - interval '1 hour'`));
  if ((hourly?.n ?? 0) >= HOURLY_REPORT_LIMIT) return { ok: false, error: "rate_limited" };

  await db.insert(schema.report).values({
    reporterId: params.reporterId,
    targetType: params.targetType,
    targetId: params.targetId,
    reason: params.reason,
    note: note.value,
  });
  return { ok: true };
}

export interface ReportView {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  reporterUsername: string | null;
  createdAt: string;
}

const REPORT_STATUS_SET = new Set(["pending", "actioned", "dismissed"]);
function toReportStatus(value: string): ReportStatus {
  return REPORT_STATUS_SET.has(value) ? (value as ReportStatus) : "pending";
}

export async function listReports(status: ReportStatus, limit = 50): Promise<ReportView[]> {
  const rows = await db
    .select({
      id: schema.report.id,
      targetType: schema.report.targetType,
      targetId: schema.report.targetId,
      reason: schema.report.reason,
      note: schema.report.note,
      status: schema.report.status,
      reporterUsername: schema.user.username,
      createdAt: schema.report.createdAt,
    })
    .from(schema.report)
    .innerJoin(schema.user, eq(schema.report.reporterId, schema.user.id))
    .where(eq(schema.report.status, status))
    .orderBy(desc(schema.report.createdAt))
    .limit(limit);

  return rows
    .filter((row): row is typeof row & { targetType: ReportTargetType; reason: ReportReason } => isReportTargetType(row.targetType) && isReportReason(row.reason))
    .map((row) => ({ ...row, status: toReportStatus(row.status), createdAt: row.createdAt.toISOString() }));
}

export type ResolveReportResult = { ok: true } | { ok: false; error: "not_found" | "already_handled" };

export async function resolveReport(reportId: string, moderatorId: string, action: ResolveAction): Promise<ResolveReportResult> {
  const [reportRow] = await db.select().from(schema.report).where(eq(schema.report.id, reportId)).limit(1);
  if (!reportRow) return { ok: false, error: "not_found" };
  if (reportRow.status !== "pending") return { ok: false, error: "already_handled" };

  const nextStatus = nextStatusFor(action);

  await db
    .update(schema.report)
    .set({ status: nextStatus, handledBy: moderatorId, handledAt: sql`now()` })
    .where(eq(schema.report.id, reportId));

  if (action === "remove_content" && reportRow.targetType === "post") {
    // Bildirilen gönderi, sahibi olmasa bile moderatör tarafından kaldırılabilir.
    await db.update(schema.post).set({ deletedAt: sql`now()`, body: "" }).where(eq(schema.post.id, reportRow.targetId));
  }
  if (action === "remove_content" && reportRow.targetType === "comment") {
    await db.update(schema.comment).set({ deletedAt: sql`now()` }).where(eq(schema.comment.id, reportRow.targetId));
  }

  await writeAuditLog({
    actorId: moderatorId,
    action: "report.resolve",
    targetType: reportRow.targetType,
    targetId: reportRow.targetId,
    metadata: { reportId, resolution: action },
  });

  return { ok: true };
}

