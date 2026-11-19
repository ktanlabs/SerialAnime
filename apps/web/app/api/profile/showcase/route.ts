import { normalizeShowcaseAnimeIds } from "@serialanime/shared";
import { setPinnedList, setShowcaseAnime } from "@/lib/profile/showcase";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * `{ animeIds: number[], listId: number | null }` — ikisi birlikte yazılır; vitrinin tamamı
 * tek istekte kaydedilir. Anime kimlikleri kullanıcının kütüphanesinde olmak zorunda.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeIds = normalizeShowcaseAnimeIds(body.animeIds);
  if (!animeIds) return jsonError("invalid_anime_ids", 400);

  if (body.listId !== null && (typeof body.listId !== "number" || !Number.isSafeInteger(body.listId))) {
    return jsonError("invalid_list_id", 400);
  }
  const listId = body.listId as number | null;

  // Liste önce doğrulanır: anime yazımı başarılı olup liste hatası vermesin.
  const listResult = await setPinnedList(user.id, listId);
  if (!listResult.ok) return jsonError(listResult.error, listResult.error === "list_not_public" ? 403 : 404);

  const animeOk = await setShowcaseAnime(user.id, animeIds);
  if (!animeOk) return jsonError("not_in_library", 403);

  return jsonOk({ animeIds, listId });
}
