import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { submitBugReport } from "@/lib/moderation/bug-reports";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** `{ title, description, pageUrl, appVersion?, buildId? }` — girişte oturum gerekmez, anonim gönderilebilir. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);

  const body = await readJsonObject(request);
  if (!body || typeof body.title !== "string" || typeof body.description !== "string" || typeof body.pageUrl !== "string") {
    return jsonError("invalid_body", 400);
  }

  const result = await submitBugReport(
    { title: body.title, description: body.description, pageUrl: body.pageUrl },
    {
      reporterId: user?.id ?? null,
      appVersion: typeof body.appVersion === "string" ? body.appVersion : null,
      buildId: typeof body.buildId === "string" ? body.buildId : null,
    },
  );

  if (!result.ok) return jsonError(result.error, result.error === "rate_limited" ? 429 : 400);
  return jsonOk({ ok: true, id: result.id }, 201);
}
