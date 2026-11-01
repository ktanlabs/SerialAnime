import { isReportStatusParam } from "@/lib/moderation/admin-params";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk } from "@/lib/core/http";
import { listReports } from "@/lib/moderation/reports";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await requirePermission(request, "reports.review");
  if (!check.ok) return check.response;

  const statusParam = new URL(request.url).searchParams.get("status") ?? "pending";
  if (!isReportStatusParam(statusParam)) return jsonError("invalid_status", 400);

  return jsonOk({ reports: await listReports(statusParam) });
}
