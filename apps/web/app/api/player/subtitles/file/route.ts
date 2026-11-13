import { canViewItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { parsePositiveInt } from "@/lib/core/http";
import { findTurkishSubtitle } from "@/lib/player/subtitles";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_EPISODE = 5000;

/** Türkçe altyazıyı tarayıcının doğrudan okuyabildiği WebVTT olarak döndürür. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), MAX_EPISODE);
  if (animeId === null || episode === null) return new Response("Geçersiz istek.", { status: 400 });

  const user = await getSessionUser();
  const rows = await db
    .select({
      id: schema.anime.id,
      isAdult: schema.anime.isAdult,
      displayTitle: schema.anime.displayTitle,
      titleEnglish: schema.anime.titleEnglish,
      titleRomaji: schema.anime.titleRomaji,
      titleNative: schema.anime.titleNative,
      format: schema.anime.format,
      seasonYear: schema.anime.seasonYear,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);

  const anime = rows[0];
  if (!anime) return new Response("Bulunamadı.", { status: 404 });
  if (!canViewItem(user?.viewer ?? null, { isAdult: anime.isAdult })) {
    return new Response("Yetkisiz.", { status: 403 });
  }

  const titles = [anime.displayTitle, anime.titleEnglish, anime.titleRomaji, anime.titleNative].filter(
    (title): title is string => typeof title === "string" && title.trim() !== "",
  );

  const subtitle = await findTurkishSubtitle({
    titles: Array.from(new Set(titles)),
    episode,
    year: anime.seasonYear ?? null,
    isMovie: anime.format === "MOVIE",
  }).catch(() => null);

  if (!subtitle) return new Response("Altyazı bulunamadı.", { status: 404 });

  return new Response(subtitle.vtt, {
    headers: {
      "content-type": "text/vtt; charset=utf-8",
      "cache-control": "private, max-age=3600",
      "x-subtitle-release": encodeURIComponent(subtitle.release).slice(0, 200),
    },
  });
}
