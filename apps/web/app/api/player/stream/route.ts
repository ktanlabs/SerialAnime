import { after } from "next/server";
import { canViewItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import type { PlayerCachedSource } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { isStreamBlocked, readCachedStream, STREAM_SAFETY_MARGIN_MS, writeResolvedStream } from "@/lib/player/bridge";
import { resolveAnilibriaEpisode } from "@/lib/player/anilibria-source";
import { FAST_LINK_TTL_MS, FAST_PROVIDER, resolveFastEpisode } from "@/lib/player/fast-source";
import { recordResolveMetric } from "@/lib/player/metrics";
import { prefetchNextEpisode } from "@/lib/player/prefetch";
import { mediaPath } from "@/lib/player/sign";
import { resolveTurkanimeEpisode } from "@/lib/player/turkanime-source";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_EPISODE = 5000;
/** Yalnızca Türkçe altyazılı/ dublajlı kaynaklar öncelikli servis edilir. */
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

/**
 * Kaynak Türkçe mi?
 *
 * Etiket boşsa kaynak kabul edilir (Türk sağlayıcıların çoğu etiket vermez). Etiket varsa hem
 * kalite hem sunucu adı birlikte bakılır: yabancı dil işareti (`GerDub`, `EngSub`...) hangisinde
 * geçerse geçsin kaynak elenir.
 */
function isTurkishSource(source: { quality: string | null; server: string | null }): boolean {
  const label = `${source.quality ?? ""} ${source.server ?? ""}`.trim().toLowerCase();
  if (!label) return true;
  if (TURKISH_MARKERS.some((marker) => label.includes(marker))) return true;
  return !FOREIGN_MARKERS.some((marker) => label.includes(marker));
}

/**
 * İstemciye verilen kaynak.
 *
 * Sunucu/site adı DIŞARI verilmez: kaynak listesinde başka sitelerin adı görünmesin diye
 * `server` her zaman `null` döner; oynatıcı "Kaynak 1, Kaynak 2" diye adlandırır.
 */
function present(sources: PlayerCachedSource[]) {
  return sources.map((source) => ({
    url: mediaPath(source.url, source.referer ?? null),
    type: source.type,
    quality: source.quality,
    server: null,
  }));
}

/**
 * Bölüm akışı.
 *
 * Sıra:
 *  1. `player_stream_cache` — Türkçe kaynaklar varsa hemen servis edilir.
 *  2. Hızlı API (`ewgsta`) Türkçe kipte → yoksa turkanime.to.
 *  3. Hiçbiri yoksa **yabancı yedek**: önce anilibria.top (altyazısız HLS), olmazsa hızlı
 *     API'nin yansıma CDN'leri. Oynatıcı bu kaynakta Türkçe altyazıyı OpenSubtitles'tan kendisi açar.
 */
export async function GET(request: Request) {
  const startedAt = Date.now();
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), MAX_EPISODE);
  const freshRequested = url.searchParams.get("fresh") === "1";
  if (animeId === null || episode === null) return jsonError("invalid_request", 400);

  const elapsed = () => Date.now() - startedAt;

  const user = await getSessionUser();
  const viewer = user?.viewer ?? null;

  const rows = await db
    .select({
      id: schema.anime.id,
      isAdult: schema.anime.isAdult,
      episodes: schema.anime.episodes,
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

  const titles = [
    anime.displayTitle,
    anime.titleEnglish,
    anime.titleRomaji,
    anime.titleNative,
  ].filter((title): title is string => typeof title === "string" && title.trim() !== "");

  const respond = (
    provider: string,
    list: PlayerCachedSource[],
    expiresAt: Date,
    leaves: boolean,
    foreign: boolean,
  ) => {
    if (leaves) {
      after(async () => {
        await prefetchNextEpisode({
          animeId: anime.id,
          episode,
          episodeCount: anime.episodes,
          titles,
        }).catch(() => undefined);
      });
    }
    return jsonOk({
      provider,
      sources: present(list),
      subtitles: [],
      foreign,
      expiresAt: new Date(Math.max(expiresAt.getTime(), Date.now())).toISOString(),
    });
  };

  // Hak sahibi talebiyle kaldırılan içerik: ne önbellekten servis edilir ne de yeniden çözülür.
  if (await isStreamBlocked(anime.id, episode).catch(() => false)) {
    recordResolveMetric({
      animeId: anime.id,
      episodeNumber: episode,
      source: "web",
      outcome: "blocked",
      cacheLayer: "none",
      durationMs: elapsed(),
    });
    return jsonError("dmca_blocked", 451);
  }

  /* ------------------------------------------------------------ önbellek */

  // Tazeleme isteğinde eski kayıt hemen silinmez: çözücü geçici olarak boş dönerse
  // aşağıda yedek olarak kullanılır. Başarılı çözüm zaten kaydı üzerine yazar.
  const cached = await readCachedStream(anime.id, episode).catch(() => null);
  if (cached) {
    const fresh =
      !freshRequested && cached.expiresAt.getTime() > Date.now() + STREAM_SAFETY_MARGIN_MS;
    const turkish = cached.sources.filter((source) => !source.foreign && isTurkishSource(source));
    const foreignSources = cached.sources.filter((source) => source.foreign);

    if (fresh && turkish.length > 0) {
      recordResolveMetric({
        animeId: anime.id,
        episodeNumber: episode,
        source: "web",
        outcome: "ready",
        cacheLayer: cached.provider === FAST_PROVIDER ? "l0" : "l3",
        durationMs: elapsed(),
      });
      return respond(cached.provider, turkish, cached.expiresAt, true, false);
    }
    if (fresh && foreignSources.length > 0) {
      recordResolveMetric({
        animeId: anime.id,
        episodeNumber: episode,
        source: "web",
        outcome: "ready",
        cacheLayer: cached.provider === FAST_PROVIDER ? "l0" : "l3",
        durationMs: elapsed(),
      });
      return respond(cached.provider, foreignSources, cached.expiresAt, true, true);
    }
    /*
     * Kaynak listesi boşsa ve işaret tazeyse bölüm ZATEN taranmıştır: "kaynak yok" işaretinin
     * ömrü dolmadıkça yeniden taranmaz. İşaret eskiyse aşağıdaki akış bir kez daha dener.
     */
    if (!freshRequested && cached.sources.length === 0 && cached.expiresAt.getTime() > Date.now()) {
      recordResolveMetric({
        animeId: anime.id,
        episodeNumber: episode,
        source: "web",
        outcome: "no_source",
        cacheLayer: "none",
        durationMs: elapsed(),
      });
      return jsonError("no_source", 404);
    }
  }

  /* ------------------------------------------------- Türkçe: hızlı API (L1) */

  const fast = await resolveFastEpisode({ titles, episode }).catch((error: unknown) => {
    console.error(`[player] L1 çözümlemesi düştü (${anime.id}/${episode})`, error);
    return null;
  });
  if (fast && fast.sources.length > 0) {
    await writeResolvedStream({
      animeId: anime.id,
      episode,
      provider: fast.provider,
      sources: fast.sources,
      ttlMs: FAST_LINK_TTL_MS,
    }).catch((error: unknown) => {
      console.error(`[player] L1 kaydı yazılamadı (${anime.id}/${episode})`, error);
    });
    recordResolveMetric({
      animeId: anime.id,
      episodeNumber: episode,
      source: "web",
      outcome: "ready",
      cacheLayer: "l1",
      durationMs: elapsed(),
    });
    return respond(fast.provider, fast.sources, new Date(Date.now() + FAST_LINK_TTL_MS), false, false);
  }

  /* ------------------------------------------------------ Türkçe: turkanime */

  const turkanime = await resolveTurkanimeEpisode({ titles, episode }).catch((error: unknown) => {
    console.error(`[player] turkanime çözümlemesi düştü (${anime.id}/${episode})`, error);
    return null;
  });
  if (turkanime && turkanime.sources.length > 0) {
    await writeResolvedStream({
      animeId: anime.id,
      episode,
      provider: turkanime.provider,
      sources: turkanime.sources,
      ttlMs: turkanime.ttlMs,
    }).catch((error: unknown) => {
      console.error(`[player] turkanime kaydı yazılamadı (${anime.id}/${episode})`, error);
    });
    recordResolveMetric({
      animeId: anime.id,
      episodeNumber: episode,
      source: "web",
      outcome: "ready",
      cacheLayer: "l2",
      durationMs: elapsed(),
    });
    return respond(turkanime.provider, turkanime.sources, new Date(Date.now() + turkanime.ttlMs), false, false);
  }

  /* ------------------------------------------------- yabancı: anilibria (HLS) */

  const anilibria = await resolveAnilibriaEpisode({ titles, episode }).catch((error: unknown) => {
    console.error(`[player] anilibria çözümlemesi düştü (${anime.id}/${episode})`, error);
    return null;
  });
  if (anilibria && anilibria.sources.length > 0) {
    await writeResolvedStream({
      animeId: anime.id,
      episode,
      provider: anilibria.provider,
      sources: anilibria.sources,
      ttlMs: anilibria.ttlMs,
    }).catch((error: unknown) => {
      console.error(`[player] anilibria kaydı yazılamadı (${anime.id}/${episode})`, error);
    });
    recordResolveMetric({
      animeId: anime.id,
      episodeNumber: episode,
      source: "web",
      outcome: "ready",
      cacheLayer: "l1",
      durationMs: elapsed(),
    });
    return respond(anilibria.provider, anilibria.sources, new Date(Date.now() + anilibria.ttlMs), true, true);
  }

  /* ---------------------------------------------------- yabancı yedek (yansıma) */

  const foreign = await resolveFastEpisode({ titles, episode, foreign: true }).catch((error: unknown) => {
    console.error(`[player] yabancı yedek çözümlemesi düştü (${anime.id}/${episode})`, error);
    return null;
  });
  if (foreign && foreign.sources.length > 0) {
    await writeResolvedStream({
      animeId: anime.id,
      episode,
      provider: foreign.provider,
      sources: foreign.sources,
      ttlMs: FAST_LINK_TTL_MS,
    }).catch((error: unknown) => {
      console.error(`[player] yabancı yedek kaydı yazılamadı (${anime.id}/${episode})`, error);
    });
    recordResolveMetric({
      animeId: anime.id,
      episodeNumber: episode,
      source: "web",
      outcome: "ready",
      cacheLayer: "l1",
      durationMs: elapsed(),
    });
    return respond(foreign.provider, foreign.sources, new Date(Date.now() + FAST_LINK_TTL_MS), true, true);
  }

  /* ------------------------------------------- eski önbellek yedeği
   * Tüm çözücüler başarısız olduysa ama daha önce çalışmış bir kayıt varsa onu servis et:
   * "kaynak var ama şu an bulunamadı" hatası kullanıcıya ulaşmasın. Kayıt kısa ömürle sunulur,
   * sonraki istekte yeniden çözülür.
   */
  if (cached && cached.sources.length > 0) {
    const staleTurkish = cached.sources.filter((source) => !source.foreign && isTurkishSource(source));
    if (staleTurkish.length > 0) {
      return respond(cached.provider, staleTurkish, new Date(Date.now() + 2 * 60_000), false, false);
    }
    const staleForeign = cached.sources.filter((source) => source.foreign);
    if (staleForeign.length > 0) {
      return respond(cached.provider, staleForeign, new Date(Date.now() + 2 * 60_000), false, true);
    }
  }

  recordResolveMetric({
    animeId: anime.id,
    episodeNumber: episode,
    source: "web",
    outcome: "no_source",
    cacheLayer: "none",
    durationMs: elapsed(),
  });
  return jsonError("no_source", 404);
}
