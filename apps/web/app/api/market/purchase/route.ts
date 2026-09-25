import { jsonError, jsonOk, readJsonObject } from "@/lib/http";
import { purchaseMarketItem } from "@/lib/gamification";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

const ERROR_STATUS: Record<string, number> = { not_found: 404, already_owned: 409, insufficient_credits: 402 };

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.itemId !== "string") return jsonError("invalid_body", 400);

  const result = await purchaseMarketItem(user.id, body.itemId);
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ newBalance: result.value.newBalance });
}
