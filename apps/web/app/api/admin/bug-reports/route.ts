import { BUG_REPORT_STATUSES } from "@serialanime/shared";
import { jsonError, jsonOk } from "@/lib/core/http";
import { listBugReports } from "@/lib/moderation/bug-reports";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

function isBugStatus(value: string): value is (typeof BUG_REPORT_STATUSES)[number] {
  return (BUG_REPORT_STATUSES as readonly string[]).includes(value);
}

export async function GET(request: Request) {
  const check = await requirePermission(request, "bugs.review");
  if (!check.ok) return check.response;

  const statusParam = new URL(request.url).searchParams.get("status") ?? "open";
  if (!isBugStatus(statusParam)) return jsonError("invalid_status", 400);

  return jsonOk({ reports: await listBugReports(statusParam) });
}
