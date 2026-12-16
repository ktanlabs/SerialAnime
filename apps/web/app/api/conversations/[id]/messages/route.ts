import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { listMessages, sendMessage } from "@/lib/community/messaging";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { isFeatureEnabled } from "@/lib/system/flags";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS = {
  not_found: 404,
  blocked: 403,
  banned: 403,
  frozen: 403,
  muted: 403,
  age_restricted: 403,
  invalid_text: 400,
  invalid_reply: 400,
  request_pending: 429,
  rate_limited: 429,
  insert_failed: 500,
} as const;

/** `?after=<seq>` — son mesajlar + karşı tarafın teslim/okundu sırası. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return jsonError("invalid_body", 400);

  const after = Number(new URL(request.url).searchParams.get("after") ?? "0");
  const page = await listMessages(
    user.id,
    id,
    Number.isInteger(after) && after >= 0 ? after : 0,
  );
  return page ? jsonOk(page) : jsonError("not_found", 404);
}

/** `{ text, replyToId? }` — mesaj metni. Sunucu şifreleyerek saklar; istemci anahtar üretmez. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "social");
  if (block) return jsonError(block, 403);
  if (!(await isFeatureEnabled("messages_enabled"))) return jsonError("feature_disabled", 503);

  const { id } = await context.params;
  const body = await readJsonObject(request);
  if (!UUID_RE.test(id) || !body) return jsonError("invalid_body", 400);
  const text = typeof body.text === "string" ? body.text : "";
  const animeId =
    body.animeId === undefined || body.animeId === null ? null : parsePositiveInt(body.animeId);
  if (body.animeId !== undefined && body.animeId !== null && animeId === null)
    return jsonError("invalid_body", 400);
  if (text.trim().length === 0 && animeId === null) return jsonError("invalid_body", 400);

  const result = await sendMessage(user.id, id, text, body.replyToId, animeId);
  return result.ok
    ? jsonOk({ seq: result.seq }, 201)
    : jsonError(result.error, STATUS[result.error]);
}
