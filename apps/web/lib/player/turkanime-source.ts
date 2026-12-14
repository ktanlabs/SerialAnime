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
 * Desteklenen hoster'lar:
 *  - `my.mail.ru`  — `/+/video/meta/<id>` JSON'u doğrudan MP4 verir (1080p + 360p).
 *  - `sendvid.com` — sayfa doğrudan MP4 verir; adresin ömrü `validto` ile sınırlı (~1 gün).
 *  - `video.sibnet.ru` — sayfa doğrudan MP4 verir.
 *  - `uqload.vc` — sayfadaki paketlenmiş betikten HLS (`master.m3u8`) çıkar; ömrü `s`+`e` verir.
 *
 * Diğer hoster'lar (ok.ru, vk.com, abyssplayer, voe, yourupload, Google Drive) atlanır:
 * adresleri kısa ömürlü token ya da tarayıcıda JS/oturum ister.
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
const MAX_EMBEDS = 6;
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
  quality: string | null;
  server: string;
  referer: string | null;
  ttlMs: number;
}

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

/** mail.ru: künye ucu doğrudan MP4 listesi verir (1080p, 360p). */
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
      quality: typeof video.key === "string" ? video.key : null,
      server: "mail.ru",
      referer: "https://my.mail.ru/",
      ttlMs: TURKANIME_TTL_MS,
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
  return [{ url, quality: null, server: "sendvid", referer: `${baseUrl()}/`, ttlMs }];
}

/** sibnet: oynatıcı betiğinde doğrudan MP4 yolu var. */
async function sibnetSources(hosterUrl: string): Promise<HostSource[]> {
  const html = await fetchText(hosterUrl, `${baseUrl()}/`);
  if (!html) return [];
  const match = html.match(/(?:https?:\/\/video\.sibnet\.ru)?(\/v\/\d+\/?(?:[a-z0-9]+)?\.mp4)/i);
  if (!match) return [];
  const url = new URL(match[0], "https://video.sibnet.ru").toString();
  return [{ url, quality: null, server: "sibnet", referer: "https://video.sibnet.ru/", ttlMs: 60 * 60_000 }];
}

/**
 * uqload: sayfa, `eval(function(p,a,c,k,e,d)...)` ile paketlenmiş bir betik taşır.
 *
 * Paketi çözmek tarayıcı gerektirmez: Dean Edwards'ın paketleyicisi sözcük sözlüğünü geri
 * yerine koyar. Sonuçta `master.m3u8` adresi (kısa ömürlü jetonla) ortaya çıkar; oynatıcı HLS'i
 * zaten destekliyor.
 */
export function unpackPacker(payload: string, radix: number, count: number, words: string): string {
  const dictionary = words.split("|");
  const encode = (value: number, base: number): string => {
    const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let text = "";
    let remaining = value;
    while (remaining > 0) {
      text = alphabet[remaining % base] + text;
      remaining = Math.floor(remaining / base);
    }
    return text || "0";
  };

  let decoded = payload;
  for (let index = count - 1; index >= 0; index -= 1) {
    const word = dictionary[index];
    if (!word) continue;
    decoded = decoded.replace(new RegExp(`\\b${encode(index, radix)}\\b`, "g"), word);
  }
  return decoded;
}

/** Paketlenmiş betikten HLS adresini çıkarır. */
export function extractPackedHls(html: string): string | null {
  const match = html.match(
    /eval\(function\(p,a,c,k,e,d\)[\s\S]*?\}\('([\s\S]*?)',(\d+),(\d+),'([\s\S]*?)'\.split\('\|'\)/,
  );
  if (!match) return null;
  const decoded = unpackPacker(match[1] ?? "", Number(match[2]), Number(match[3]), match[4] ?? "");
  return decoded.match(/https:\/\/[^"'\\\s]+\.m3u8[^"'\\\s]*/)?.[0] ?? null;
}

/** uqload: jetonlu HLS listesi. Ömür `s` (başlangıç) + `e` (saniye) alanlarından hesaplanır. */
async function uqloadSources(hosterUrl: string): Promise<HostSource[]> {
  const html = await fetchText(hosterUrl, `${baseUrl()}/`);
  if (!html) return [];
  const url = extractPackedHls(html);
  if (!url) return [];
  const params = new URL(url).searchParams;
  const start = Number(params.get("s") ?? 0);
  const life = Number(params.get("e") ?? 0);
  const ttlMs =
    start > 0 && life > 0 ? Math.max(60_000, (start + life) * 1000 - Date.now() - 5 * 60_000) : 60 * 60_000;
  return [{ url, quality: null, server: "uqload", referer: "https://uqload.vc/", ttlMs }];
}

function parseQuality(value: string | null): number {
  const match = value?.match(/(\d{3,4})p/);
  return match ? Number(match[1]) : 0;
}

/** Hoster adresini kaynağa çevirir; desteklenmeyen hoster boş liste döndürür. */
async function sourcesFromHoster(hosterUrl: string): Promise<HostSource[]> {
  if (/my\.mail\.ru/.test(hosterUrl)) return mailRuSources(hosterUrl);
  if (/sendvid\.com/.test(hosterUrl)) return sendVidSources(hosterUrl);
  if (/video\.sibnet\.ru/.test(hosterUrl)) return sibnetSources(hosterUrl);
  if (/uqload\./.test(hosterUrl)) return uqloadSources(hosterUrl);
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
  if (type.includes("mpegurl")) return true;
  return type.startsWith("video/") || type.includes("octet-stream");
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
     * Hoster'lar paralel açılır: her embed sayfası ayrı bir istek ve bazı hoster'lar (sibnet)
     * zaman aşımına kadar bekler. Sırayla açılırsa tek bölüm 15 saniyeyi geçiyordu.
     */
    const hosters = (
      await Promise.all(embeds.map((embed) => hosterOf(embed, episodeUrl)))
    ).filter((url): url is string => url !== null);

    const groups = await Promise.all(hosters.map((hoster) => sourcesFromHoster(hoster).catch(() => [])));
    const collected: HostSource[] = [];
    for (const source of groups.flat()) {
      if (collected.length >= MAX_SOURCES) break;
      if (collected.some((item) => item.url === source.url)) continue;
      collected.push(source);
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
      sources: playable.map((source) => ({
        url: source.url,
        type: source.url.includes(".m3u8") ? "hls" : "file",
        server: source.server,
        quality: source.quality,
        referer: source.referer,
      })),
    };
  }

  return null;
}
