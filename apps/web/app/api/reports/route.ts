import { createReport } from "@/lib/moderation/reports";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const ERROR_STATUS: Record<string, number> = { invalid_target: 400, invalid_reason: 400, invalid_note: 400, rate_limited: 429 };

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.targetType !== "string" || typeof body.targetId !== "string" || typeof body.reason !== "string") {
    return jsonError("invalid_body", 400);
  }

  const result = await createReport({
    reporterId: user.id,
    targetType: body.targetType,
    targetId: body.targetId,
    reason: body.reason,
    note: typeof body.note === "string" ? body.note : "",
  });
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ ok: true }, 201);
}
