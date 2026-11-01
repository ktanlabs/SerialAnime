import "server-only";

import { parseMalRating, type MalRating } from "@serialanime/shared";

export type JikanResult =
  | { kind: "rating"; rating: MalRating | null }
  | { kind: "rate_limited" }
  | { kind: "error" };

/**
 * MyAnimeList yaş derecesi (Jikan v4). Oran sınırı ~3 istek/sn: çağıran taraf araya bekleme koyar.
 * `rating: null` → MAL'da derece yok / tanınmadı (tekrar tekrar sorulmaması için çağıran işaretler).
 */
export async function fetchMalRating(malId: number): Promise<JikanResult> {
  try {
    const response = await fetch(`https://api.jikan.moe/v4/anime/${malId}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });

    if (response.status === 429) return { kind: "rate_limited" };
    if (response.status === 404) return { kind: "rating", rating: null };
    if (!response.ok) return { kind: "error" };

    const payload = (await response.json()) as { data?: { rating?: string | null } };
    return { kind: "rating", rating: parseMalRating(payload.data?.rating) };
  } catch {
    return { kind: "error" };
  }
}
