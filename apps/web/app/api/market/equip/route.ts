import { FEATURES, MARKET_ITEM_KINDS, getMarketItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { equipItem, listOwnedItems } from "@/lib/engagement/gamification";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** `{ itemId: string | null }` — null, o türdeki öğeyi çıkarır (varsayılana döner). */
export async function POST(request: Request) {
  if (!FEATURES.cosmetics) return jsonError("not_found", 404);

  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || (body.itemId !== null && typeof body.itemId !== "string")) return jsonError("invalid_body", 400);

  if (body.itemId === null) {
    // Hangi türün çıkarılacağını bilmek için ayrıca `kind` istenir.
    if (typeof body.kind !== "string" || !(MARKET_ITEM_KINDS as readonly string[]).includes(body.kind)) {
      return jsonError("invalid_body", 400);
    }
    await equipItem(user.id, body.kind, null);
    // Avatar kuşanması kaldırılınca profil fotoğrafı da temizlenir.
    if (body.kind === "avatar") {
      await db.update(schema.user).set({ image: null }).where(eq(schema.user.id, user.id));
    }
    return jsonOk({ ok: true });
  }

  const item = getMarketItem(body.itemId);
  if (!item) return jsonError("not_found", 404);

  const owned = await listOwnedItems(user.id);
  if (!owned.has(item.id)) return jsonError("not_owned", 403);

  await equipItem(user.id, item.kind, item.id);
  // Avatar öğeleri yalnızca kuşanma kaydı değildir: profil fotoğrafını da değiştirir.
  if (item.kind === "avatar") {
    await db.update(schema.user).set({ image: item.value }).where(eq(schema.user.id, user.id));
  }
  return jsonOk({ ok: true });
}
