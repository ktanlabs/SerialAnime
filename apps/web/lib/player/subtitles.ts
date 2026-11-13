import "server-only";

import { inflateRawSync } from "node:zlib";

/**
 * Türkçe altyazı servisi.
 *
 * Kaynak: OpenSubtitles'ın herkese açık XML arama uç noktası (`sublanguageid-tur`).
 * API anahtarı gerekmez; sonuçlar yalnızca Türkçe olarak süzülür. İndirilen ZIP içindeki ilk
 * SRT dosyası çıkarılıp WebVTT'ye çevrilir ve kısa süre bellekte tutulur.
 *
 * Ağ hatası, engelleme veya sonuç yokluğu oynatmayı ASLA bozmaz: çağıran taraf boş liste alır ve
 * oynatıcı altyazısız devam eder.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const SEARCH_TIMEOUT_MS = 12_000;
const DOWNLOAD_TIMEOUT_MS = 18_000;
const CACHE_TTL_MS = 6 * 60 * 60_000;

interface SubtitleEntry {
  id: string;
  downloadUrl: string;
  episode: number | null;
  season: number | null;
  year: number | null;
  downloads: number;
  release: string;
}

export interface TurkishSubtitle {
  /** WebVTT metni. */
  vtt: string;
  /** Kaynak sürüm adı (oynatıcıda etiket olarak kullanılabilir). */
  release: string;
}

const searchCache = new Map<string, { expiresAt: number; entries: SubtitleEntry[] }>();
const vttCache = new Map<string, { expiresAt: number; subtitle: TurkishSubtitle | null }>();

/** `S02E27`, `Episode 15`, `Ep09` ve `- 01` gibi sürüm adlarından bölüm numarasını yakalar. */
function releaseMatchesEpisode(release: string, episode: number): boolean {
  if (!release) return false;
  const n = String(episode);
  const patterns = [
    new RegExp(`s\\d{1,2}\\s*e0*${n}\\b`, "i"),
    new RegExp(`\\bepisode\\s*0*${n}\\b`, "i"),
    new RegExp(`\\bep\\.?\\s*0*${n}\\b`, "i"),
    new RegExp(`-\\s*0*${n}\\b`),
  ];
  return patterns.some((pattern) => pattern.test(release));
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function cdata(value: string | undefined): string {
  if (!value) return "";
  const match = value.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  return decodeEntities((match?.[1] ?? value).trim());
}

function tag(block: string, name: string): string {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return cdata(match?.[1]);
}

function attr(block: string, tagName: string, attrName: string): string | null {
  const match = block.match(new RegExp(`<${tagName}\\b[^>]*\\b${attrName}='([^']*)'`, "i"));
  return match?.[1] ? decodeEntities(match[1]) : null;
}

/** OpenSubtitles XML'ini yararlı alanlara indirger. */
function parseEntries(xml: string): SubtitleEntry[] {
  const blocks = xml.match(/<subtitle>[\s\S]*?<\/subtitle>/gi) ?? [];
  const entries: SubtitleEntry[] = [];

  for (const block of blocks) {
    const language = tag(block, "LanguageName").toLowerCase();
    const iso = tag(block, "ISO639").toLowerCase();
    if (language !== "turkish" && iso !== "tr" && iso !== "tur") continue;

    const format = tag(block, "SubFormat").toLowerCase();
    if (format && format !== "srt" && format !== "vtt") continue;

    const id = tag(block, "IDSubtitle") || (block.match(/<IDSubtitle\b[^>]*>(\d+)/i)?.[1] ?? "");
    const downloadUrl =
      attr(block, "IDSubtitle", "LinkDownload") ??
      (attr(block, "IDSubtitleFile", "LinkDownload") || null);
    if (!id || !downloadUrl) continue;

    const episodeRaw = tag(block, "SeriesEpisode");
    const seasonRaw = tag(block, "SeriesSeason");
    const yearRaw = tag(block, "MovieYear");
    const downloadsRaw = tag(block, "SubDownloadsCnt");

    entries.push({
      id,
      downloadUrl,
      episode: episodeRaw ? Number(episodeRaw) : null,
      season: seasonRaw ? Number(seasonRaw) : null,
      year: yearRaw ? Number(yearRaw) : null,
      downloads: downloadsRaw ? Number(downloadsRaw) || 0 : 0,
      release: tag(block, "MovieReleaseName") || tag(block, "MovieName") || "Türkçe altyazı",
    });
  }

  return entries.sort((left, right) => right.downloads - left.downloads);
}

async function searchOpenSubtitles(title: string): Promise<SubtitleEntry[]> {
  const url = `https://www.opensubtitles.org/en/search/sublanguageid-tur/moviename-${encodeURIComponent(
    title,
  )}/xml`;
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, "accept-language": "tr,en;q=0.8" },
    cache: "no-store",
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  });
  if (!response.ok) return [];
  const xml = await response.text();
  return parseEntries(xml);
}

/** Bir ZIP arşivindeki ilk .srt/.vtt dosyasını (deflate veya stored) çıkarır. */
function extractSubtitleFile(buffer: Buffer): string | null {
  // EOCD: dosya sonundan geriye doğru taranır (yorum alanı en fazla 64 KB).
  let eocd = -1;
  for (let offset = buffer.length - 22; offset >= Math.max(0, buffer.length - 65_557); offset -= 1) {
    if (buffer.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) return null;

  const entries = buffer.readUInt16LE(eocd + 10);
  let cursor = buffer.readUInt32LE(eocd + 16);

  for (let index = 0; index < entries; index += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) return null;
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");

    if (/\.(srt|vtt)$/i.test(name) && localOffset + 30 <= buffer.length) {
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const data = buffer.subarray(dataStart, dataStart + compressedSize);
      try {
        const raw = method === 0 ? data : method === 8 ? inflateRawSync(data) : null;
        if (!raw) return null;
        const utf8 = raw.toString("utf8");
        // Bozuk UTF-8'de U+FFFD yoğunsa Türkçe Windows kodlamasına düşülür.
        const broken = (utf8.match(/\uFFFD/g) ?? []).length;
        const text = broken > 3 ? new TextDecoder("windows-1254").decode(raw) : utf8;
        return text.replace(/^\uFEFF/, "");
      } catch {
        return null;
      }
    }

    cursor += 46 + nameLength + extraLength + commentLength;
  }

  return null;
}

/** SRT'yi tarayıcının doğrudan okuyabileceği WebVTT'ye çevirir. */
export function srtToVtt(input: string): string {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!text) return "WEBVTT\n";
  if (/^WEBVTT\b/i.test(text)) return text;

  // OpenSubtitles'ın ücretsiz indirmelere eklediği tanıtım cümlesini at.
  const blocks = text
    .split(/\n{2,}/)
    .filter((block) => block.trim() !== "" && !/opensubtitles\.org|vip üye|reklamları kaldırmak/i.test(block));

  const body = blocks
    .map((block) =>
      block
        .split("\n")
        .filter((line) => !/^\d+$/.test(line.trim()))
        .map((line) => line.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2"))
        .join("\n"),
    )
    .join("\n\n");

  return `WEBVTT\n\n${body}\n`;
}

async function downloadSubtitle(entry: SubtitleEntry): Promise<TurkishSubtitle | null> {
  const response = await fetch(entry.downloadUrl, {
    headers: { "user-agent": USER_AGENT, "accept-language": "tr,en;q=0.8" },
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok) return null;
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length === 0 || buffer.length > 4_000_000) return null;

  const source = extractSubtitleFile(buffer);
  if (!source) return null;
  const vtt = srtToVtt(source);
  if (vtt.length < 16) return null;
  return { vtt, release: entry.release };
}

/**
 * Anime için en uygun Türkçe altyazıyı bulur. Bölüm numarası eşleşmesi önceliklidir; yıl
 * yakınlığı ikinci sıradadır. Sonuç yoksa null döner (oynatıcı altyazısız devam eder).
 */
export async function findTurkishSubtitle(input: {
  titles: string[];
  episode: number;
  year: number | null;
  isMovie: boolean;
}): Promise<TurkishSubtitle | null> {
  const cacheKey = `${input.titles[0] ?? "?"}:${input.episode}:${input.isMovie ? "movie" : "series"}`;
  const cached = vttCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.subtitle;

  let chosen: SubtitleEntry | null = null;
  for (const title of input.titles) {
    const trimmed = title.trim();
    if (trimmed.length < 2) continue;

    let cachedList = searchCache.get(trimmed);
    if (!cachedList || cachedList.expiresAt <= Date.now()) {
      const fresh = await searchOpenSubtitles(trimmed).catch(() => []);
      cachedList = { expiresAt: Date.now() + CACHE_TTL_MS, entries: fresh };
      searchCache.set(trimmed, cachedList);
    }

    const candidates = input.isMovie
      ? cachedList.entries.map((entry) => ({ entry, exact: true }))
      : cachedList.entries
          .map((entry) => ({ entry, exact: entry.episode === input.episode }))
          .filter(({ entry, exact }) => exact || releaseMatchesEpisode(entry.release, input.episode));

    chosen =
      candidates
        .slice()
        .sort((left, right) => {
          // Önce doğrudan bölüm alanı eşleşmesi, sonra sürüm adındaki bölüm numarası.
          const rank = Number(right.exact) - Number(left.exact);
          const leftYear = input.year && left.entry.year ? Math.abs(left.entry.year - input.year) : 999;
          const rightYear = input.year && right.entry.year ? Math.abs(right.entry.year - input.year) : 999;
          return rank || leftYear - rightYear || right.entry.downloads - left.entry.downloads;
        })
        .map(({ entry }) => entry)[0] ?? null;
    if (chosen) break;
  }

  const subtitle = chosen ? await downloadSubtitle(chosen).catch(() => null) : null;
  vttCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, subtitle });
  return subtitle;
}
