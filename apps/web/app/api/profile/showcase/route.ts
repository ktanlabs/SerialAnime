import { normalizeShowcaseAnimeIds, normalizeShowcaseBadgeIds } from "@serialanime/shared";
import { hasAllBadges, setPinnedList, setShowcaseAnime, setShowcaseBadges } from "@/lib/profile/showcase";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

/**
 * `{ animeIds: number[], badgeIds: string[], listId: number | null }` — hepsi birlikte yazılır;
 * vitrinin tamamı tek istekte kaydedilir. Anime kimlikleri kütüphanede, rozet kimlikleri
 * kullanıcının kazandığı rozetler arasında olmak zorunda.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "profile");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeIds = normalizeShowcaseAnimeIds(body.animeIds);
  if (!animeIds) return jsonError("invalid_anime_ids", 400);

  const badgeIds = normalizeShowcaseBadgeIds(body.badgeIds);
  if (!badgeIds) return jsonError("invalid_badge_ids", 400);

  if (body.listId !== null && (typeof body.listId !== "number" || !Number.isSafeInteger(body.listId))) {
    return jsonError("invalid_list_id", 400);
  }
  const listId = body.listId as number | null;

  // Rozet sahipliği yazmadan ÖNCE doğrulanır: yarısı yazılmış bir vitrin kalmasın.
  if (!(await hasAllBadges(user.id, badgeIds))) return jsonError("badge_not_earned", 403);

  // Liste önce doğrulanır: anime yazımı başarılı olup liste hatası vermesin.
  const listResult = await setPinnedList(user.id, listId);
  if (!listResult.ok) return jsonError(listResult.error, listResult.error === "list_not_public" ? 403 : 404);

  const animeOk = await setShowcaseAnime(user.id, animeIds);
  if (!animeOk) return jsonError("not_in_library", 403);

  const badgeOk = await setShowcaseBadges(user.id, badgeIds);
  if (!badgeOk) return jsonError("badge_not_earned", 403);

  return jsonOk({ animeIds, badgeIds, listId });
}
