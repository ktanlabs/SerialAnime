import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { requireAnyPermission } from "@/lib/auth/require-permission";
import { reviewSanctionAppeal } from "@/lib/moderation/sanctions";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, number> = {
  not_found: 404,
  no_pending_appeal: 409,
  invalid_decision: 400,
};

/** `{ decision: "approve" | "reject", note?: string }` — bekleyen ban itirazını sonuçlandırır. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const check = await requireAnyPermission(request, ["users.ban", "users.manage"]);
  if (!check.ok) return check.response;

  const { id } = await context.params;
  const sanctionId = parsePositiveInt(id);
  if (sanctionId === null) return jsonError("invalid_id", 400);

  const body = await readJsonObject(request);
  if (!body || (body.decision !== "approve" && body.decision !== "reject")) {
    return jsonError("invalid_decision", 400);
  }
  if (body.note !== undefined && body.note !== null && typeof body.note !== "string") {
    return jsonError("invalid_body", 400);
  }

  const result = await reviewSanctionAppeal({
    sanctionId,
    reviewerId: check.user.id,
    decision: body.decision,
    note: typeof body.note === "string" ? body.note : null,
  });
  if (!result.ok) return jsonError(result.error, ERRORS[result.error] ?? 400);
  return jsonOk({ ok: true });
}
