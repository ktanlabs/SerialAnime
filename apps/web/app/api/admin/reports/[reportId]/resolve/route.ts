import { resolveReport } from "@/lib/moderation/reports";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ reportId: string }>;
}

const ERROR_STATUS: Record<string, number> = { not_found: 404, already_handled: 409 };

export async function POST(request: Request, context: Context) {
  const check = await requirePermission(request, "reports.review");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  const action = body?.action;
  if (action !== "dismiss" && action !== "remove_content") return jsonError("invalid_body", 400);

  // İçerik kaldırma yetkisi ayrıca kontrol edilir: "raporları incele" izni tek başına silme yetkisi vermez.
  if (action === "remove_content") {
    const removalCheck = await requirePermission(request, "content.remove");
    if (!removalCheck.ok) return removalCheck.response;
  }

  const { reportId } = await context.params;
  const result = await resolveReport(reportId, check.user.id, action);
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ ok: true });
}
