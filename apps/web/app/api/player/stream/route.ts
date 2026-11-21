import { canViewItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import {
  bridgeConfigured,
  isStreamBlocked,
  NO_SOURCE_TTL_MS,
  readCachedStream,
  requestResolve,
} from "@/lib/player/bridge";
import { mediaPath } from "@/lib/player/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// İlk çözümleme GitHub Actions'ta yapılır; oynatıcı bu uç noktayı birkaç saniyede bir yoklar.
export const maxDuration = 30;

const MAX_EPISODE = 5000;
/** Oynatıcının yoklama aralığı (saniye). */
const RETRY_AFTER_SEC = 4;

/** Yalnızca Türkçe altyazılı kaynaklar servis edilir. */
const TURKISH_MARKERS = ["tur", "türk", "trsub", "trdub", "altyazı"];
const FOREIGN_MARKERS = [
  "eng",
  "ger",
  "deu",
  "pol",
  "spa",
  "esp",
  "fre",
  "fra",
  "ita",
  "rus",
  "jap",
  "ara",
  "hin",
];

function isTurkishSource(quality: string | null): boolean {
  const label = (quality ?? "").toLowerCase();
  if (!label) return true;
  if (TURKISH_MARKERS.some((marker) => label.includes(marker))) return true;
  return !FOREIGN_MARKERS.some((marker) => label.includes(marker));
}

/**
 * Bölüm akışı.
 *
 * Kaynaklar imzalı olduğundan önbellekten (`player_stream_cache`) servis edilir. Önbellek boş ya da
 * süresi dolmuşsa GitHub Actions'taki çözücü tetiklenir ve istemciye `202 { status: "pending" }`
 * döner; oynatıcı hazır olana kadar sorar.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), MAX_EPISODE);
  if (animeId === null || episode === null) return jsonError("invalid_request", 400);

  const user = await getSessionUser();
  const viewer = user?.viewer ?? null;

  const rows = await db
    .select({
      id: schema.anime.id,
      isAdult: schema.anime.isAdult,
      displayTitle: schema.anime.displayTitle,
      titleEnglish: schema.anime.titleEnglish,
      titleRomaji: schema.anime.titleRomaji,
      titleNative: schema.anime.titleNative,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);

  const anime = rows[0];
  if (!anime) return jsonError("not_found", 404);
  if (!canViewItem(viewer, { isAdult: anime.isAdult })) return jsonError("forbidden", 403);

  // Hak sahibi talebiyle kaldırılan içerik: ne önbellekten servis edilir ne de yeniden çözülür.
  if (await isStreamBlocked(anime.id, episode).catch(() => false)) {
    return jsonError("dmca_blocked", 451);
  }

  const cached = await readCachedStream(anime.id, episode).catch(() => null);
  if (cached) {
    // Yabancı dilli kaynaklar (ör. aniworld'un [GerDub]/[EngSub] etiketleri) gösterilmez.
    const turkish = cached.sources.filter((source) => isTurkishSource(source.quality));
    /*
     * Kaynak listesi boşsa bölüm ZATEN taranmıştır: "kaynak yok" işaretinin ömrü dolmadıkça yeniden
     * tarama yapılmaz. Ömrü dolduysa (aşağıdaki akış) bir kez daha denenir.
     */
    if (turkish.length === 0) {
      const negativeMarkerFresh = cached.expiresAt.getTime() > Date.now();
      if (negativeMarkerFresh) return jsonError("no_source", 404);
      // Süresi dolmuş "kaynak yok" işareti: bir kez daha taranır (aşağıda requestResolve).
    } else {
      return jsonOk({
        provider: cached.provider,
        sources: turkish.map((source) => ({
          // Hoster'ın beklediği Referer imzaya gömülür; proxy onu upstream'e taşır.
          url: mediaPath(source.url, source.referer ?? null),
          type: source.type,
          quality: source.quality,
          server: source.server,
        })),
        subtitles: [],
        // Adreslerin kendi ömrü dolmuş olabilir; oynatıcı açamadığı kaynağı bildirir.
        expiresAt: new Date(
          Math.max(cached.expiresAt.getTime(), Date.now() + NO_SOURCE_TTL_MS),
        ).toISOString(),
      });
    }
  }

  if (!bridgeConfigured()) return jsonError("player_unconfigured", 503);

  const titles = [
    anime.displayTitle,
    anime.titleEnglish,
    anime.titleRomaji,
    anime.titleNative,
  ].filter((title): title is string => typeof title === "string" && title.trim() !== "");

  const dispatched = await requestResolve({ animeId: anime.id, episode, titles }).catch(
    () => false,
  );
  if (!dispatched) return jsonError("bridge_unavailable", 502);

  return jsonOk({ status: "pending", retryAfter: RETRY_AFTER_SEC }, 202);
}
