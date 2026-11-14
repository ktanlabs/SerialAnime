import { FEATURES, MARKET_ITEMS } from "@serialanime/shared";
import { getBalance, getEquippedItems, listOwnedItems } from "@/lib/engagement/gamification";
import { jsonError, jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!FEATURES.xpMarket) return jsonError("not_found", 404);

  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [owned, equipped, balance] = await Promise.all([
    listOwnedItems(user.id),
    getEquippedItems(user.id),
    getBalance(user.id),
  ]);

  return jsonOk({
    items: MARKET_ITEMS.map((item) => ({ ...item, owned: owned.has(item.id), equipped: equipped[item.kind] === item.id })),
    credits: balance.credits,
  });
}
