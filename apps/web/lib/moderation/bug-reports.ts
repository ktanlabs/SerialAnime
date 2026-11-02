import "server-only";

import { count, db, desc, eq, schema, sql } from "@serialanime/db";
import { validateBugReport, type BugReportInput, type BugReportStatus } from "@serialanime/shared";

const HOURLY_LIMIT_PER_IDENTITY = 10;
/** Kimliksiz gönderimlerde IP saklamıyoruz; bu yüzden kişi başı değil, TÜM anonim bildirimler için saatlik genel tavan (taşkını durdurur). */
const HOURLY_LIMIT_ANONYMOUS_TOTAL = 20;

export type SubmitBugReportResult = { ok: true; id: number } | { ok: false; error: "invalid_report" | "rate_limited" };

export async function submitBugReport(input: BugReportInput, params: { reporterId: string | null; appVersion: string | null; buildId: string | null }): Promise<SubmitBugReportResult> {
  const validated = validateBugReport(input);
  if (!validated.ok) return { ok: false, error: "invalid_report" };

  if (params.reporterId) {
    const [hourly] = await db
      .select({ n: count() })
      .from(schema.bugReport)
      .where(sql`${schema.bugReport.reporterId} = ${params.reporterId} and ${schema.bugReport.createdAt} > now() - interval '1 hour'`);
    if ((hourly?.n ?? 0) >= HOURLY_LIMIT_PER_IDENTITY) return { ok: false, error: "rate_limited" };
  } else {
    const [hourly] = await db
      .select({ n: count() })
      .from(schema.bugReport)
      .where(sql`${schema.bugReport.reporterId} is null and ${schema.bugReport.createdAt} > now() - interval '1 hour'`);
    if ((hourly?.n ?? 0) >= HOURLY_LIMIT_ANONYMOUS_TOTAL) return { ok: false, error: "rate_limited" };
  }

  const [row] = await db
    .insert(schema.bugReport)
    .values({
      reporterId: params.reporterId,
      title: validated.value.title,
      description: validated.value.description,
      pageUrl: validated.value.pageUrl,
      appVersion: params.appVersion,
      buildId: params.buildId,
    })
    .returning({ id: schema.bugReport.id });
  if (!row) throw new Error("Hata bildirimi kaydedilemedi.");
  return { ok: true, id: row.id };
}

export interface BugReportView {
  id: number;
  title: string;
  description: string;
  pageUrl: string;
  appVersion: string | null;
  buildId: string | null;
  status: BugReportStatus;
  createdAt: string;
}

const STATUS_SET = new Set(["open", "triaged", "resolved", "wont_fix"]);
function toStatus(value: string): BugReportStatus {
  return STATUS_SET.has(value) ? (value as BugReportStatus) : "open";
}

export async function listBugReports(status: BugReportStatus, limit = 50): Promise<BugReportView[]> {
  const rows = await db.select().from(schema.bugReport).where(eq(schema.bugReport.status, status)).orderBy(desc(schema.bugReport.createdAt)).limit(limit);
  return rows.map((row) => ({ ...row, status: toStatus(row.status), createdAt: row.createdAt.toISOString() }));
}

export async function updateBugReportStatus(id: number, status: BugReportStatus): Promise<boolean> {
  const updated = await db.update(schema.bugReport).set({ status }).where(eq(schema.bugReport.id, id)).returning({ id: schema.bugReport.id });
  return updated.length > 0;
}
