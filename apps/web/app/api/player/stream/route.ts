import { after } from "next/server";
import { canViewItem } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import {
  bridgeConfigured,
  isStreamBlocked,
  readCachedStream,
  readProviderEpisode,
  readProviderMatch,
  requestResolve,
  STREAM_SAFETY_MARGIN_MS,
  writeResolvedStream,
} from "@/lib/player/bridge";
import { FAST_LINK_TTL_MS, FAST_PROVIDER, resolveFastEpisode } from "@/lib/player/fast-source";
import { type CacheLayer, recordResolveMetric, recordResolveMetricThrottled } from "@/lib/player/metrics";
import { prefetchNextEpisode } from "@/lib/player/prefetch";
import { providerRouting } from "@/lib/player/providers";
import { mediaPath } from "@/lib/player/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// İlk çözümleme GitHub Actions'ta yapılır; oynatıcı bu uç noktayı birkaç saniyede bir yoklar.
export const maxDuration = 30;

const MAX_EPISODE = 5000;
/** Oynatıcının yoklama aralığı (saniye). */
const RETRY_AFTER_SEC = 4;
/** "Hazırlanıyor" ölçümünün yazılma aralığı: her yoklamada yazılmasın. */
const PENDING_METRIC_WINDOW_MS = 30_000;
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

/**
 * Kaynak Türkçe mi?
 *
 * Etiket boşsa kaynak kabul edilir (Türk sağlayıcıların çoğu etiket vermez). Etiket varsa hem
 * kalite hem sunucu adı birlikte bakılır: yabancı dil işareti (`GerDub`, `EngSub`...) hangisinde
 * geçerse geçsin kaynak elenir. Önceden yalnızca kalite alanı okunuyordu ve işaretsiz alan
 * yabancı kaynağı içeri alıyordu.
 */
function isTurkishSource(source: { quality: string | null; server: string | null }): boolean {
  const label = `${source.quality ?? ""} ${source.server ?? ""}`.trim().toLowerCase();
  if (!label) return true;
  if (TURKISH_MARKERS.some((marker) => label.includes(marker))) return true;
  return !FOREIGN_MARKERS.some((marker) => label.includes(marker));
}

/**
 * Bölüm akışı.
 *
 * Üç katman sırayla denenir:
 *  1. `player_stream_cache` — imzalı akış adresi (saatler yaşar). Varsa hemen servis edilir.
 *  2. `provider_episodes` — sağlayıcı bölüm sayfasının adresi (30 gün yaşar).
 *  3. `provider_matches` — anime düzeyinde sağlayıcı eşleşmesi (30 gün yaşar). Bölüm hiç
 *     görülmediyse bile arama atlanır.
 *
 * Hiçbiri yoksa soğuk yol: başlıkla arama. Yalnızca anime daha önce hiç çözülmediyse çalışır.
 *
 * Çözümleme GitHub Actions'ta yapılır: sağlayıcılar veri merkezi IP'lerini engelliyor, bu yüzden
 * sayfa isteği sunucu fonksiyonundan değil worker'dan yapılır. İstemci `202 { status: "pending" }`
 * alır ve hazır olana kadar sorar.
 */
export async function GET(request: Request) {
  const startedAt = Date.now();
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), MAX_EPISODE);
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

  const cached = await readCachedStream(anime.id, episode).catch(() => null);
  if (cached) {
    // Yabancı dilli kaynaklar (ör. aniworld'un [GerDub]/[EngSub] etiketleri) gösterilmez.
    const turkish = cached.sources.filter((source) => isTurkishSource(source));
    /*
     * Kaynak listesi boşsa bölüm ZATEN taranmıştır: "kaynak yok" işaretinin ömrü dolmadıkça yeniden
     * tarama yapılmaz. Ömrü dolduysa (aşağıdaki akış) bir kez daha denenir.
     */
    if (turkish.length === 0) {
      if (cached.expiresAt.getTime() > Date.now()) {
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
      // Süresi dolmuş "kaynak yok" işareti: bir kez daha taranır (aşağıda requestResolve).
    } else if (cached.expiresAt.getTime() > Date.now() + STREAM_SAFETY_MARGIN_MS) {
      recordResolveMetric({
        animeId: anime.id,
        episodeNumber: episode,
        source: "web",
        outcome: "ready",
        // L1 kayıtları da bu tabloda durur; kaynağına göre ayrılır.
        cacheLayer: cached.provider === FAST_PROVIDER ? "l0" : "l3",
        durationMs: elapsed(),
      });

      // Faz 3: kullanıcı bu bölümü izlerken sonraki bölüm hazırlansın. Yanıtı beklemez.
      after(async () => {
        const storedMatches =
          (await readProviderEpisode(anime.id, episode).catch(() => null))?.matches ??
          (await readProviderMatch(anime.id).catch(() => null))?.matches ??
          [];
        await prefetchNextEpisode({
          animeId: anime.id,
          episode,
          episodeCount: anime.episodes,
          titles,
          matches: storedMatches,
        }).catch(() => undefined);
      });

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
        /*
         * Gerçek bitiş: imzalı adresin ömrü. Önceden `max(..., now + 10 dk)` yazılıyordu; istemci
         * ölü adresi taze sanıp kullanıyordu. Süre geçmişse istemci yeniden ister, sunucu L2'den
         * saniyeler içinde yeni adres üretir.
         */
        expiresAt: new Date(Math.max(cached.expiresAt.getTime(), Date.now())).toISOString(),
      });
    }
    /*
     * İmzalı adreslerin ömrü doldu: bayat adres gösterilmez. Akış, saklanan sağlayıcı sayfa
     * adresinden (L2) yeniden üretilir; arama yapılmadığı için bu yol birkaç saniye sürer.
     */
  }

  /*
   * L1: hızlı API (kalıcı MP4). İki JSON isteğiyle bölümün adresi bulunur ve aylarca geçerli olarak
   * önbelleğe yazılır. Böylece kullanıcı beklemez, GitHub Actions hiç tetiklenmez. Adres ölüyse
   * oynatıcı `/api/player/report` ile düşürür, sonraki açılış alt katmana iner.
   */
  const fast = await resolveFastEpisode({ titles, episode }).catch((error: unknown) => {
    console.error(`[player] L1 çözümlemesi düştü (${anime.id}/${episode})`, error);
    return null;
  });
  if (fast && fast.sources.length > 0) {
    /*
     * Yazma hatası oynatmayı durdurmaz ama SESSİZ de kalmaz: kayıt yazılamazsa L0 kazancı
     * oluşmaz ve her açılışta API'ye gidilir. Günlükte görünmesi bunu fark ettirir.
     */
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

    return jsonOk({
      provider: fast.provider,
      sources: fast.sources.map((source) => ({
        /*
         * Adres imzalı proxy'den verilir. Doğrudan CDN adresi tarayıcıda AÇILMIYOR: kaynak
         * `cross-origin-resource-policy: same-origin` gönderiyor ve Chrome isteği
         * "ERR_BLOCKED_BY_RESPONSE.NotSameOrigin" ile kesiyor (ölçüldü). Proxy aynı zamanda
         * kaynak bozuk raporunun adresi de taşır.
         */
        url: mediaPath(source.url, source.referer ?? null),
        type: source.type,
        quality: source.quality,
        server: source.server,
      })),
      subtitles: [],
      expiresAt: new Date(Date.now() + FAST_LINK_TTL_MS).toISOString(),
    });
  }

  if (!bridgeConfigured()) return jsonError("player_unconfigured", 503);

  /*
   * L2: bu bölümün sağlayıcı adresleri. Yoksa L1: animenin sağlayıcı eşleşmesi (bölüm kimliği
   * çözücüde bulunur). İkisi de yoksa soğuk yol.
   */
  const episodeMatch = await readProviderEpisode(anime.id, episode).catch(() => null);
  const animeMatch = episodeMatch ? null : await readProviderMatch(anime.id).catch(() => null);
  const matches = episodeMatch?.matches ?? animeMatch?.matches ?? [];
  const layer: CacheLayer = episodeMatch ? "l2" : animeMatch ? "l1" : "cold";

  const routing = await providerRouting().catch(() => ({ priority: [], skip: [] }));

  const dispatched = await requestResolve({
    animeId: anime.id,
    episode,
    titles,
    matches,
    priority: routing.priority,
    skip: routing.skip,
  }).catch(() => false);
  if (!dispatched) {
    recordResolveMetric({
      animeId: anime.id,
      episodeNumber: episode,
      source: "web",
      outcome: "error",
      cacheLayer: layer,
      durationMs: elapsed(),
    });
    return jsonError("bridge_unavailable", 502);
  }

  recordResolveMetricThrottled(`pending:${anime.id}:${episode}`, PENDING_METRIC_WINDOW_MS, {
    animeId: anime.id,
    episodeNumber: episode,
    source: "web",
    outcome: "pending",
    cacheLayer: layer,
    durationMs: elapsed(),
  });

  return jsonOk({ status: "pending", retryAfter: RETRY_AFTER_SEC }, 202);
}
