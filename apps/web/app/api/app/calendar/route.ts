import { currentSeason, type AnimeSeason } from "@serialanime/shared";
import { jsonOk } from "@/lib/core/http";
import { listAiringBetween, listSeason } from "@/lib/catalog/catalog";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const SEASON_ORDER: AnimeSeason[] = ["WINTER", "SPRING", "SUMMER", "FALL"];
const SEASONS = new Set<string>(SEASON_ORDER);

function seasonParam(value: string | null, fallback: AnimeSeason): AnimeSeason {
  return value !== null && SEASONS.has(value) ? (value as AnimeSeason) : fallback;
}

function yearParam(value: string | null, fallback: number): number {
  const n = value === null ? NaN : Number(value);
  return Number.isInteger(n) && n >= 1960 && n <= 2100 ? n : fallback;
}

/**
 * Yayın takvimi. Sitenin `/takvim` sayfasıyla aynı iki kaynak:
 * sezonluk katalog listesi ve iki haftalık yayın programı (`airingSchedule`).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const user = await sessionUserFromHeaders(request.headers);
  const viewer = user?.viewer ?? null;
  const now = new Date();
  const current = currentSeason(now);
  const season = seasonParam(url.searchParams.get("sezon"), current.season);
  const year = yearParam(url.searchParams.get("yil"), current.year);

  const [items, airing] = await Promise.all([
    listSeason(viewer, { season, year }, 40).catch(() => []),
    listAiringBetween(viewer, new Date(now.getTime() - 86_400_000), new Date(now.getTime() + 13 * 86_400_000), 200).catch(() => []),
  ]);

  return jsonOk({
    current: { season: current.season, year: current.year },
    selected: { season, year },
    items,
    airing,
    serverTime: now.toISOString(),
  });
}
