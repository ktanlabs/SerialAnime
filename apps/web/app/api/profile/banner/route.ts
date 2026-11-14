import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { equipItem } from "@/lib/engagement/gamification";
import { BANNER_EQUIP_KIND, bannerByKey, bannerValue } from "@/lib/profile/banners";

export const dynamic = "force-dynamic";

/** `{ key }` — market dışı varsayılan banner seçimini kaydeder. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.key !== "string") return jsonError("invalid_body", 400);

  const banner = bannerByKey(body.key);
  if (!banner) return jsonError("unknown_banner", 400);

  await equipItem(user.id, BANNER_EQUIP_KIND, bannerValue(banner.key));
  return jsonOk({ key: banner.key });
}
