import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { markDelivered } from "@/lib/community/messaging";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `{ seq }` — bu sıraya kadarki mesajlar cihaza ulaştı (teslim bilgisi). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (
    !UUID_RE.test(id) ||
    !body ||
    typeof body.seq !== "number" ||
    !Number.isInteger(body.seq) ||
    body.seq < 0
  ) {
    return jsonError("invalid_body", 400);
  }
  return (await markDelivered(user.id, id, body.seq))
    ? jsonOk({ ok: true })
    : jsonError("not_found", 404);
}
