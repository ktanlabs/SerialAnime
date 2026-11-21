import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { normalizePreferredGenres } from "@/lib/profile/genres";
import { getGenrePreferences, saveGenrePreferences } from "@/lib/profile/preferences";

export const dynamic = "force-dynamic";

/** Onboarding durumu: kapı bileşeni ve stepper bu uç noktadan okur. */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const preferences = await getGenrePreferences(user.id);
  return jsonOk({
    genres: preferences.genres,
    completed: preferences.completedAt !== null,
  });
}

/**
 * Tür tercihlerini kaydeder. Boş dizi "şimdilik atla" demektir; yine de tamamlandı işaretlenir ki
 * kullanıcı her girişte tekrar sorulmasın.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const genres = normalizePreferredGenres(body.genres);
  if (genres === null) return jsonError("invalid_genres", 400);

  await saveGenrePreferences(user.id, genres);
  return jsonOk({ genres, completed: true });
}
