import { BUG_REPORT_STATUSES } from "@serialanime/shared";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { updateBugReportStatus } from "@/lib/moderation/bug-reports";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ id: string }>;
}

function isBugStatus(value: unknown): value is (typeof BUG_REPORT_STATUSES)[number] {
  return typeof value === "string" && (BUG_REPORT_STATUSES as readonly string[]).includes(value);
}

export async function PATCH(request: Request, context: Context) {
  const check = await requirePermission(request, "bugs.review");
  if (!check.ok) return check.response;

  const id = parsePositiveInt((await context.params).id);
  const body = await readJsonObject(request);
  if (id === null || !isBugStatus(body?.status)) return jsonError("invalid_body", 400);

  const updated = await updateBugReportStatus(id, body.status);
  return updated ? jsonOk({ ok: true }) : jsonError("not_found", 404);
}
