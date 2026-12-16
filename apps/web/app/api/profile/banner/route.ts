import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { equipItem } from "@/lib/engagement/gamification";
import { BANNER_EQUIP_KIND, bannerByKey, bannerValue } from "@/lib/profile/banners";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const IMAGE_MAX = 500;

/** `{ color }`, `{ image }` veya `{ key }` — profil kapak seçimini kaydeder. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "profile");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  if (typeof body.color === "string") {
    if (!HEX_COLOR.test(body.color)) return jsonError("invalid_color", 400);
    await equipItem(user.id, BANNER_EQUIP_KIND, `color:${body.color.toLowerCase()}`);
    return jsonOk({ color: body.color.toLowerCase() });
  }

  if (typeof body.image === "string") {
    if (body.image.length > IMAGE_MAX) return jsonError("invalid_body", 400);
    let url: URL;
    try {
      url = new URL(body.image);
    } catch {
      return jsonError("invalid_body", 400);
    }
    if (url.protocol !== "https:") return jsonError("invalid_body", 400);
    // Parantez ve tırnak CSS değerini bozmasın.
    if (/["'()\\\s]/.test(body.image)) return jsonError("invalid_body", 400);
    await equipItem(user.id, BANNER_EQUIP_KIND, `image:${body.image}`);
    return jsonOk({ image: body.image });
  }

  if (typeof body.key === "string") {
    const banner = bannerByKey(body.key);
    if (!banner) return jsonError("unknown_banner", 400);
    await equipItem(user.id, BANNER_EQUIP_KIND, bannerValue(banner.key));
    return jsonOk({ key: banner.key });
  }

  return jsonError("invalid_body", 400);
}
