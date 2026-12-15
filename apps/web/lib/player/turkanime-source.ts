import "server-only";

import type { PlayerCachedSource } from "@serialanime/db";
import { seasonOf, titleScore } from "@/lib/player/fast-source";

/**
 * Turkanime (turkanime.to) katmanı.
 *
 * Katalog (ewgsta) 530 başlıkla sınırlı; dışında kalan animeler burada aranır. Site HTML
 * sunucuda üretiliyor, yani tarayıcı çalıştırmadan okunabilir:
 *
 *   GET /ara?q=<başlık>            -> anime kartları (slug + ad)
 *   GET /anime/<slug>/             -> bölüm bağlantıları (/video/<slug>-<N>-bolum/)
 *   GET /video/<slug>-<N>-bolum/   -> gömülü oynatıcı bağlantıları (/embed/<id>?expires&signature)
 *   GET /embed/<id>?...            -> hoster sayfası (iframe src)
 *
 * Embed katmanı imzalı ama ömrü ~1 gün. Bu yüzden embed adresi saklanmaz; her çözümlemede
 * yeniden alınır. Hoster'dan çıkan **doğrudan MP4** adresi önbelleğe yazılır (7 gün).
 *
 * Desteklenen hoster'lar (hepsi 15 Aralık 2026'da bu sunucudan 206 video/mp4 verdi):
 *  - `my.mail.ru`  — `/+/video/meta/<id>` JSON'u doğrudan MP4 verir (1080p + 360p).
 *  - `sendvid.com` — sayfa doğrudan MP4 verir; adresin ömrü `validto` ile sınırlı (~1 gün).
 *  - `yourupload.com` — sayfa `vidcache.net` MP4 adresini verir; adres youupload Referer'ıyla
 *    açılır (başka Referer 500 döner).
 *
 * Atlanan hoster'lar ve nedeni (canlı ölçüm):
 *  - `uqload.vc`, `abyssplayer.com` — HLS listesi IP'ye bağlı jetonla veriliyor; adres başka
 *    sunucudan açılınca 403 dönüyor.
 *  - `video.sibnet.ru` — sunucudan 403 (yönetim kuralı).
 *  - `voe.sx` — sayfa JS/localStorage yönlendirmesi döndürüyor; düz HTTP ile adres çıkmıyor.
 *  - `ok.ru`, `vk.com`, `mp4upload`, Google Drive — oturum/JS isteyen oynatıcı; MP4 adresi sayfada yok.
 */

/** Önbellek satırında görünen sağlayıcı adı. */
export const TURKANIME_PROVIDER = "turkanime";

/** Doğrudan MP4 adreslerinin ömrü. Adres bozulursa oynatıcı `/api/player/report` ile düşürür. */
export const TURKANIME_TTL_MS = 7 * 24 * 60 * 60_000;

const DEFAULT_BASE_URL = "https://turkanime.to";
const TIMEOUT_MS = 7_000;
/** Toplam çözümleme bütçesi: oynatıcı bu katmanda dakikalarca beklemesin. */
const BUDGET_MS = 15_000;
const MAX_TITLES = 3;
const MAX_CANDIDATES = 3;
/**
 * Bölüm sayfasında 40-50 embed olabiliyor; kullanışlı hoster'lar listenin sonlarında (sendvid,
 * yourupload). Embed'ler bu kadar parça hâlinde açılır ve yeterli aday toplanınca durulur.
 */
const MAX_EMBEDS = 48;
const EMBED_BATCH = 12;
const MAX_SOURCES = 4;
const MIN_SCORE = 0.45;
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Katman açık mı. `PLAYER_TURKANIME=0` ile kapatılır. */
export function turkanimeEnabled(): boolean {
  const flag = process.env.PLAYER_TURKANIME?.trim().toLowerCase();
  return flag !== "0" && flag !== "off" && flag !== "false";
}

function baseUrl(): string {
  const configured = process.env.PLAYER_TURKANIME_URL?.trim();
  return (configured && configured.startsWith("https://") ? configured : DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export interface TurkanimeEpisode {
  provider: string;
  title: string;
  score: number;
  sources: PlayerCachedSource[];
  ttlMs: number;
}

interface HostSource {
  url: string;
  type: "file" | "hls";
  quality: string | null;
  /** Sunucu adı yalnızca sunucu tarafında tutulur; istemciye gönderilmez. */
  server: string;
  referer: string | null;
  ttlMs: number;
}
const FILE_TTL_MS = 6 * 60 * 60_000;

interface AnimeCandidate {
  slug: string;
  title: string;
  score: number;
}

/** Küçük bir HTML getirici: tarayıcı başlıkları ve Referer hoster'ların beklediği gibi. */
async function fetchText(url: string, referer: string | null): Promise<string | null> {
  const headers: Record<string, string> = { "user-agent": USER_AGENT, accept: "text/html,*/*" };
  if (referer) headers.referer = referer;
  const response = await fetch(url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) {
    void response?.body?.cancel().catch(() => undefined);
    return null;
  }
  return response.text().catch(() => null);
}

function decodeEntities(value: string): string {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#039;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

/**
 * Arama sonucundaki anime kartları. Başlık `kart-ust-ad` sınıfında duruyor.
 *
 * Aynı `slug` sayfada iki kez geçiyor (afiş + başlık bağlantısı); tekilleştirilir.
 */
function parseAnimeCards(html: string): { slug: string; title: string }[] {
  const pattern =
    /href="https:\/\/turkanime\.to\/anime\/([a-z0-9-]+)\/"[^>]*>[\s\S]{0,400}?class="kart-ust-ad">([^<]+)</g;
  const found = new Map<string, string>();
  for (const match of html.matchAll(pattern)) {
    const slug = match[1];
    const title = decodeEntities(match[2] ?? "").trim();
    if (slug && title && !found.has(slug)) found.set(slug, title);
  }
  return [...found.entries()].map(([slug, title]) => ({ slug, title }));
}

/** Sezon işaretli başlıkta yalnızca aynı sezonun kaydı kabul edilir (yanlış sezon oynamasın). */
function seasonMatches(wanted: string, candidate: string): boolean {
  const season = seasonOf(wanted);
  return season === null || seasonOf(candidate) === season;
}

/** Başlıkları `/ara?q=` ile arar; puanlanmış adaylar döner. */
export async function searchAnime(titles: string[]): Promise<AnimeCandidate[]> {
  const queries: string[] = [];
  for (const title of titles.slice(0, MAX_TITLES)) {
    const trimmed = title.trim();
    if (!trimmed) continue;
    queries.push(trimmed);
    const beforeColon = trimmed.split(":")[0]?.trim() ?? "";
    if (beforeColon && beforeColon !== trimmed) queries.push(beforeColon);
  }

  const pages = await Promise.all(
    queries.slice(0, MAX_TITLES).map((query) =>
      fetchText(`${baseUrl()}/ara?q=${encodeURIComponent(query)}`, `${baseUrl()}/`),
    ),
  );

  const scored = new Map<string, AnimeCandidate>();
  for (const html of pages) {
    if (!html) continue;
    for (const card of parseAnimeCards(html)) {
      let best = 0;
      for (const title of titles) {
        if (!seasonMatches(title, card.title)) continue;
        const score = titleScore(title, card.title);
        if (score > best) best = score;
      }
      if (best < MIN_SCORE) continue;
      const previous = scored.get(card.slug);
      if (!previous || previous.score < best) {
        scored.set(card.slug, { slug: card.slug, title: card.title, score: best });
      }
    }
  }

  return [...scored.values()].sort((left, right) => right.score - left.score).slice(0, MAX_CANDIDATES);
}

/**
 * Anime sayfasındaki bölüm bağlantısı.
 *
 * Sayfada başka animelerin bölüm bağlantıları da var (kenar çubuğu); bu yüzden yalnızca bu
 * animenin slug'ıyla başlayan bağlantılar okunur.
 */
export function findEpisodeUrl(html: string, animeSlug: string, episode: number): string | null {
  const pattern = /href="https:\/\/turkanime\.to\/video\/([a-z0-9-]+)-(\d+)-bolum\/"/g;
  for (const match of html.matchAll(pattern)) {
    const slug = match[1] ?? "";
    const number = Number(match[2]);
    if (number !== episode) continue;
    if (slug !== animeSlug && !slug.startsWith(`${animeSlug}-`)) continue;
    return `${baseUrl()}/video/${slug}-${number}-bolum/`;
  }
  /*
   * Filmlerde bölüm işareti yok: tek bağlantı `/video/<slug>/` biçiminde ve 1. bölüm sayılır.
   */
  if (episode === 1 && html.includes(`href="${baseUrl()}/video/${animeSlug}/"`)) {
    return `${baseUrl()}/video/${animeSlug}/`;
  }
  return null;
}

/** Anime sayfasındaki sayısal kimlik (bölüm listesi AJAX ucu bunu ister). */
export function parseAnimeId(html: string): string | null {
  const match = html.match(/animeId=(\d+)/) ?? html.match(/data-anime="(\d+)"/);
  return match?.[1] ?? null;
}

/**
 * Bölüm listesi.
 *
 * Anime sayfasının kendisi yalnızca son bölümleri taşıyor; tam liste `/ajax/bolumler` ucundan
 * geliyor. Bu yüzden önce orası okunur, olmazsa sayfanın kendisine bakılır.
 */
async function episodeListHtml(animeHtml: string, animePage: string): Promise<string> {
  const animeId = parseAnimeId(animeHtml);
  if (!animeId) return animeHtml;
  const html = await fetchText(`${baseUrl()}/ajax/bolumler?animeId=${animeId}`, animePage);
  return html ?? animeHtml;
}

/** Bölüm sayfasındaki embed adresleri (imzalı, ~1 gün ömürlü). */
export function parseEmbeds(html: string): string[] {
  const pattern = /embed\/(\d+)\?expires=(\d+)&(?:amp;)?signature=([a-f0-9]+)/g;
  const urls: string[] = [];
  for (const match of html.matchAll(pattern)) {
    if (urls.length >= MAX_EMBEDS) break;
    const url = `${baseUrl()}/embed/${match[1]}?expires=${match[2]}&signature=${match[3]}`;
    if (!urls.includes(url)) urls.push(url);
  }
  return urls;
}

/** Embed sayfasındaki hoster adresi (`iframe src`). */
function parseHosterUrl(html: string): string | null {
  const match = html.match(/<iframe[^>]+src="(https?:\/\/[^"]+)"/i);
  return match ? decodeEntities(match[1] ?? "") : null;
}

/** Embed sayfasını açar; içindeki hoster adresini döndürür. */
async function hosterOf(embedUrl: string, referer: string): Promise<string | null> {
  const html = await fetchText(embedUrl, referer);
  return html ? parseHosterUrl(html) : null;
}

/**
 * mail.ru adresinin ömrü.
 *
 * Adres `expire_at` (saniye) taşıyor; süresi geçmiş adres oynatıcıda takılıyor. Ömür bu değerden
 * hesaplanır, yoksa altı saat varsayılır. Beş dakika pay bırakılır: adres oynatma sırasında ölmesin.
 */
function mailRuTtl(url: string): number {
  const expireAt = Number(new URL(url).searchParams.get("expire_at") ?? 0);
  if (!Number.isFinite(expireAt) || expireAt <= 0) return 6 * 60 * 60_000;
  return Math.max(60_000, expireAt * 1000 - Date.now() - 5 * 60_000);
}

/** mail.ru: künye metodu doğrudan MP4 listesi verir (1080p, 360p). */
async function mailRuSources(hosterUrl: string): Promise<HostSource[]> {
  const match = hosterUrl.match(/\/video\/(?:embed\/)?_?myvideo\/(\d+)|video\/embed\/(\d+)/);
  const id = match?.[2] ?? match?.[1] ?? hosterUrl.match(/(\d{6,})/)?.[1];
  if (!id) return [];
  const response = await fetch(`https://my.mail.ru/+/video/meta/${id}`, {
    headers: {
      "user-agent": USER_AGENT,
      accept: "application/json",
      referer: "https://my.mail.ru/",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) {
    void response?.body?.cancel().catch(() => undefined);
    return [];
  }
  const payload = (await response.json().catch(() => null)) as
    | { videos?: { key?: unknown; url?: unknown }[] }
    | null;
  const videos = Array.isArray(payload?.videos) ? payload.videos : [];

  const sources: HostSource[] = [];
  for (const video of videos) {
    if (typeof video?.url !== "string" || video.url === "") continue;
    const absolute = video.url.startsWith("//") ? `https:${video.url}` : video.url;
    if (!absolute.startsWith("https://")) continue;
    sources.push({
      url: absolute,
      type: "file",
      quality: typeof video.key === "string" ? video.key : null,
      server: "mail.ru",
      referer: "https://my.mail.ru/",
      ttlMs: mailRuTtl(absolute),
    });
  }
  // Yüksek çözünürlük önce.
  return sources
    .sort((left, right) => parseQuality(right.quality) - parseQuality(left.quality))
    .slice(0, 2);
}

/** sendvid: sayfadaki MP4 adresi `validto` ile ölür; ömür ondan hesaplanır. */
async function sendVidSources(hosterUrl: string): Promise<HostSource[]> {
  const html = await fetchText(hosterUrl, `${baseUrl()}/`);
  if (!html) return [];
  const match = html.match(/https:\/\/videos?\d*\.sendvid\.com\/[^"'\s\\]+\.mp4[^"'\s\\]*/);
  if (!match) return [];
  const url = match[0];
  const validTo = Number(new URL(url).searchParams.get("validto") ?? 0);
  const ttlMs =
    validTo > 0 ? Math.max(60_000, validTo * 1000 - Date.now() - 5 * 60_000) : 60 * 60_000;
  return [{ url, type: "file", quality: null, server: "sendvid", referer: `${baseUrl()}/`, ttlMs }];
}

/**
 * yourupload: gömülü oynatıcı kurulumu doğrudan MP4 adresini yazar.
 *
 * Adres (`vidcache.net`) yalnızca youupload Referer'ıyla açılır; farklı Referer 500 döner
 * (ölçüldü). Referer ile 302 → 206 video/mp4. Bu yüzden referer sabit youupload'dır.
 */
async function yourUploadSources(hosterUrl: string): Promise<HostSource[]> {
  const html = await fetchText(hosterUrl, "https://www.yourupload.com/");
  if (!html) return [];
  const match = html.match(/https?:\/\/[^"'\s\\]+\.(?:mp4|m4v)(?:\?[^"'\s\\]*)?/i);
  if (!match?.[0]) return [];
  return [
    {
      url: match[0].replaceAll("\\/", "/"),
      type: "file",
      quality: null,
      server: "yourupload",
      referer: "https://www.yourupload.com/",
      ttlMs: FILE_TTL_MS,
    },
  ];
}

function parseQuality(value: string | null): number {
  const match = value?.match(/(\d{3,4})p/);
  return match ? Number(match[1]) : 0;
}

/** Hoster adresini kaynağa çevirir; desteklenmeyen hoster boş liste döndürür. */
async function sourcesFromHoster(hosterUrl: string): Promise<HostSource[]> {
  if (/my\.mail\.ru/.test(hosterUrl)) return mailRuSources(hosterUrl);
  if (/sendvid\.com/.test(hosterUrl)) return sendVidSources(hosterUrl);
  if (/yourupload\.com/.test(hosterUrl)) return yourUploadSources(hosterUrl);
  return [];
}

/** Adres gerçekten video dönüyor mu? Ölü kaynak oynatıcıya hiç gitmez. */
async function isPlayable(source: HostSource): Promise<boolean> {
  const headers: Record<string, string> = {
    "user-agent": USER_AGENT,
    accept: "*/*",
    /*
     * Range istenir ki büyük MP4'ün tamamı indirilmesin. HLS listesine Range göndermek zararsız:
     * sunucu listeyi baştan sona döndürür.
     */
    range: "bytes=0-4095",
  };
  if (source.referer) headers.referer = source.referer;
  const response = await fetch(source.url, {
    headers,
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response) return false;
  void response.body?.cancel().catch(() => undefined);
  if (!response.ok) return false;
  const type = (response.headers.get("content-type") ?? "").toLowerCase();
  return type.startsWith("video/") || type.includes("octet-stream") || type.includes("mpegurl");
}

/** Bir bölümün kaynaklarını çözer; kaynak yoksa `null`. */
export async function resolveTurkanimeEpisode(input: {
  titles: string[];
  episode: number;
}): Promise<TurkanimeEpisode | null> {
  if (!turkanimeEnabled()) return null;
  if (input.titles.length === 0 || input.episode <= 0) return null;

  const deadline = Date.now() + BUDGET_MS;
  const candidates = await searchAnime(input.titles);
  for (const candidate of candidates) {
    if (Date.now() > deadline) break;
    const animePage = `${baseUrl()}/anime/${candidate.slug}/`;
    const animeHtml = await fetchText(animePage, `${baseUrl()}/`);
    if (!animeHtml) continue;

    const listHtml = await episodeListHtml(animeHtml, animePage);
    const episodeUrl = findEpisodeUrl(listHtml, candidate.slug, input.episode);
    if (!episodeUrl) continue;

    const videoHtml = await fetchText(episodeUrl, animePage);
    if (!videoHtml) continue;

    const embeds = parseEmbeds(videoHtml);
    /*
     * Embed'ler toplu açılır (12'lik gruplar). Her sayfa ayrı bir istek; yavaş bir hoster
     * sırayla açılırsa tek bölüm 15 saniyeyi geçiyordu. Kullanışlı hoster'lar listenin sonunda
     * olduğu için yeterli aday toplanana kadar (en fazla 48 embed) devam edilir.
     */
    const collected: HostSource[] = [];
    for (let start = 0; start < embeds.length && collected.length < MAX_SOURCES; start += EMBED_BATCH) {
      if (Date.now() > deadline) break;
      const batch = embeds.slice(start, start + EMBED_BATCH);
      const hosters = (
        await Promise.all(batch.map((embed) => hosterOf(embed, episodeUrl)))
      ).filter((url): url is string => url !== null);
      const groups = await Promise.all(
        hosters.map((hoster) => sourcesFromHoster(hoster).catch(() => [])),
      );
      for (const source of groups.flat()) {
        if (collected.length >= MAX_SOURCES) break;
        if (collected.some((item) => item.url === source.url)) continue;
        collected.push(source);
      }
    }
    if (collected.length === 0) continue;

    const alive = await Promise.all(collected.map(isPlayable));
    const playable = collected.filter((_source, index) => alive[index]);
    if (playable.length === 0) continue;

    return {
      provider: TURKANIME_PROVIDER,
      title: candidate.title,
      score: candidate.score,
      ttlMs: Math.min(...playable.map((source) => source.ttlMs)),
      // Yüksek çözünürlük önce: oynatıcı ilk kaynağı açar.
      sources: playable
        .sort((left, right) => parseQuality(right.quality) - parseQuality(left.quality))
        .map((source) => ({
          url: source.url,
          type: source.type,
          server: source.server,
          quality: source.quality,
          referer: source.referer,
        })),
    };
  }

  return null;
}
