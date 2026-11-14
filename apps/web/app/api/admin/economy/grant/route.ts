import { FEATURES } from "@serialanime/shared";
import { requirePermission } from "@/lib/auth/require-permission";
import { findProfileByUsername } from "@/lib/community/social";
import { grantCredits, grantMarketItem } from "@/lib/admin/economy";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, { status: number; code: string }> = {
  user_not_found: { status: 404, code: "user_not_found" },
  item_not_found: { status: 404, code: "item_not_found" },
  already_owned: { status: 409, code: "already_owned" },
  invalid_amount: { status: 400, code: "invalid_amount" },
};

/**
 * `{ type: "item", username, itemId }` → ücretsiz kozmetik.
 * `{ type: "credits", username, amount, note? }` → Sakura yükleme.
 * Her iki işlem `xp.configure` izni ister ve denetim günlüğüne yazılır.
 */
export async function POST(request: Request) {
  if (!FEATURES.xpMarket) return jsonError("not_found", 404);

  const check = await requirePermission(request, "xp.configure");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body || typeof body.username !== "string" || body.username.trim().length < 2) {
    return jsonError("invalid_body", 400);
  }

  const profile = await findProfileByUsername(body.username.trim());
  if (!profile) return jsonError("user_not_found", 404);

  if (body.type === "item") {
    if (typeof body.itemId !== "string") return jsonError("invalid_body", 400);
    const result = await grantMarketItem({ actorId: check.user.id, targetUserId: profile.id, itemId: body.itemId });
    if (!result.ok) {
      const mapped = ERRORS[result.error] ?? { status: 400, code: result.error };
      return jsonError(mapped.code, mapped.status);
    }
    return jsonOk({ ok: true }, 201);
  }

  if (body.type === "credits") {
    const amount = typeof body.amount === "number" ? body.amount : Number(body.amount);
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 160) : null;
    const result = await grantCredits({ actorId: check.user.id, targetUserId: profile.id, amount, note });
    if (!result.ok) {
      const mapped = ERRORS[result.error] ?? { status: 400, code: result.error };
      return jsonError(mapped.code, mapped.status);
    }
    return jsonOk({ ok: true }, 201);
  }

  return jsonError("invalid_body", 400);
}
