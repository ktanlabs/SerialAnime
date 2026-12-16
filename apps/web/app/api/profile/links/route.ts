import { normalizeSocialLinks } from "@serialanime/shared";
import { setSocialLinks } from "@/lib/profile/showcase";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

/** `{ links: { label, url }[] }` — yalnızca https, etiket başına tek satır, en fazla 4. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "profile");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  const links = body ? normalizeSocialLinks(body.links) : null;
  if (!links) return jsonError("invalid_links", 400);

  await setSocialLinks(user.id, links);
  return jsonOk({ links });
}
