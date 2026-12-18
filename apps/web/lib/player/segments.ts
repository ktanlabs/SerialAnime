/**
 * Oynatıcı intro/outro segment, doğrulanmış tema müziği eşleme ve yapışkan konum hesaplama
 * yardımcıları. Tamamı saf (DOM'a dokunmayan) ve deterministiktir.
 */

export type SegmentKind = "intro" | "outro";

export interface TimeSegment {
  start: number;
  end: number;
}

export interface VerifiedSong {
  title: string;
  artist: string | null;
  album: string | null;
  source: "animethemes" | "jikan" | "audd";
  verified: true;
}

export interface PlayerSegmentsPayload {
  intro: TimeSegment | null;
  outro: TimeSegment | null;
  song: VerifiedSong | null;
  introSong: VerifiedSong | null;
  outroSong: VerifiedSong | null;
}

export interface ActiveSegment {
  kind: SegmentKind;
  start: number;
  end: number;
  label: string;
  /** Intro/outro bitişine yaklaştıkça 0'dan 1'e yumuşak biçimde artan kararma oranı. */
  fadeDarkness: number;
}

export interface AnimeThemeEntryLike {
  type?: string;
  sequence?: number | null;
  animethemeentries?: {
    episodes?: string | null;
  }[];
  song?: {
    title?: string | null;
    artists?: { name?: string | null }[];
    albums?: { name?: string | null }[];
  } | null;
}

export interface ParsedJikanTheme {
  title: string;
  artist: string | null;
  episodesText: string | null;
}

export interface DockedRectInput {
  slotRect: { top: number; left: number; width: number; height: number };
  headerBottom: number;
  viewportWidth: number;
  viewportHeight: number;
  gap?: number;
}

export interface DockedRectOutput {
  top: number;
  left: number;
  width: number;
  height: number;
  stuck: boolean;
}

const MAX_SAFE_TEXT_LEN = 160;
const SHORT_VIEWPORT_MAX_H = 520;

function sanitizeText(value: unknown, maxLen = MAX_SAFE_TEXT_LEN): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLen) : null;
}

/**
 * `"1-19"`, `"1–12"`, `"1, 3, 5-8"`, `"20-"`, `"12"`, `"eps 1-26"` gibi bölüm aralıklarını
 * güvenli biçimde kontrol eder. Biçim tanınmazsa `false` döner (tahmin yürütmez).
 */
export function parseEpisodeRange(range: string | null | undefined, targetEpisode: number): boolean {
  if (typeof range !== "string" || !Number.isInteger(targetEpisode) || targetEpisode < 1) {
    return false;
  }
  const normalized = range
    .replace(/\b(?:ep|eps|episode|episodes)\b\.?/gi, "")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return false;

  const parts = normalized.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return false;

  for (const part of parts) {
    const exact = /^(\d+)$/.exec(part);
    if (exact) {
      if (Number(exact[1]) === targetEpisode) return true;
      continue;
    }

    const openEnded = /^(\d+)\s*(?:-|\+)$/.exec(part);
    if (openEnded) {
      if (targetEpisode >= Number(openEnded[1])) return true;
      continue;
    }

    const bounded = /^(\d+)\s*-\s*(\d+)$/.exec(part);
    if (bounded) {
      const start = Number(bounded[1]);
      const end = Number(bounded[2]);
      if (start <= end && targetEpisode >= start && targetEpisode <= end) return true;
      continue;
    }
  }

  return false;
}

/**
 * Jikan/MAL tema satırlarını (ör. `#1: "Gurenge" by LiSA (eps 1-26)`) başlık, sanatçı ve
 * bölüm aralığına ayırır. Yapı belirsizse sanatçı alanını `null` bırakır (uydurmaz).
 */
export function parseJikanThemeEntry(raw: unknown): ParsedJikanTheme | null {
  if (typeof raw !== "string") return null;
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return null;

  // Başındaki "#1: " veya "1. " gibi sıra numarasını kaldır.
  text = text.replace(/^(?:#\s*\d+\s*:\s*|\d+\.\s+)/, "").trim();

  // Sondaki bölüm aralığını parantez içinden ayır.
  let episodesText: string | null = null;
  const epMatches = Array.from(text.matchAll(/\((?:ep|eps|episode|episodes)\b\.?\s*([^)]*)\)/gi));
  if (epMatches.length > 0) {
    const collected = epMatches.map((m) => m[1]?.trim() ?? "").filter(Boolean);
    episodesText = collected.length > 0 ? collected.join(", ") : null;
    text = text.replace(/\s*\((?:ep|eps|episode|episodes)\b[^)]*\)/gi, "").trim();
  }

  if (!text) return null;

  // `"Başlık" by Sanatçı` biçimi
  const quoted = /^[""「『](.+?)[""」』]\s+by\s+(.+)$/i.exec(text);
  if (quoted) {
    const title = sanitizeText(quoted[1]);
    const artist = sanitizeText(quoted[2]);
    if (title) return { title, artist, episodesText };
  }

  // `Başlık by Sanatçı` biçimi
  const bySplit = /^(.+?)\s+by\s+(.+)$/i.exec(text);
  if (bySplit) {
    const title = sanitizeText(bySplit[1]?.replace(/^[""「『]|[""」』]$/g, ""));
    const artist = sanitizeText(bySplit[2]);
    if (title) return { title, artist, episodesText };
  }

  const fallbackTitle = sanitizeText(text.replace(/^[""「『]|[""」』]$/g, ""));
  if (!fallbackTitle) return null;
  return { title: fallbackTitle, artist: null, episodesText };
}

function buildAnimeThemeSong(entry: AnimeThemeEntryLike): VerifiedSong | null {
  const title = sanitizeText(entry.song?.title);
  if (!title) return null;
  const artists = (entry.song?.artists ?? [])
    .map((item) => sanitizeText(item.name, 80))
    .filter((name): name is string => Boolean(name));
  const artist = artists.length > 0 ? artists.join(", ") : null;
  const album =
    (entry.song?.albums ?? [])
      .map((item) => sanitizeText(item.name, 120))
      .find((name): name is string => Boolean(name)) ?? null;
  return {
    title,
    artist,
    album,
    source: "animethemes",
    verified: true,
  };
}

/**
 * Doğrulanmış MAL ID eşleşmeli AnimeThemes listesinden verilen bölümün OP veya ED müziğini seçer.
 * - Önce `animethemeentries[].episodes` aralığına göre tam eşleşme arar.
 * - Çelişkili birden fazla eşleşme varsa veya aralık bilgisi yokken birden fazla tema varsa `null`
 *   döner (yanlış veya tahminî şarkı göstermez).
 */
export function pickAnimeThemeForEpisode(
  themes: AnimeThemeEntryLike[] | null | undefined,
  type: "OP" | "ED",
  episode: number,
): VerifiedSong | null {
  if (!Array.isArray(themes) || !Number.isInteger(episode) || episode < 1) return null;
  const matchingType = themes.filter((entry) => entry.type === type && buildAnimeThemeSong(entry));
  if (matchingType.length === 0) return null;

  let anyExplicitRange = false;
  const exactMatches = new Map<string, VerifiedSong>();

  for (const entry of matchingType) {
    const song = buildAnimeThemeSong(entry);
    if (!song) continue;
    const subEntries = entry.animethemeentries ?? [];
    for (const sub of subEntries) {
      const range = sub.episodes?.trim() ?? "";
      if (!range) continue;
      anyExplicitRange = true;
      if (parseEpisodeRange(range, episode)) {
        const key = `${song.title.toLowerCase()}::${(song.artist ?? "").toLowerCase()}`;
        exactMatches.set(key, song);
      }
    }
  }

  if (exactMatches.size === 1) {
    return Array.from(exactMatches.values())[0] ?? null;
  }
  if (exactMatches.size > 1) {
    // Aynı bölüm için birden fazla farklı şarkı eşleşti: belirsiz olduğu için gösterme.
    return null;
  }
  if (!anyExplicitRange && matchingType.length === 1) {
    return buildAnimeThemeSong(matchingType[0]!);
  }
  return null;
}

/**
 * Jikan `/anime/{malId}/themes` listesinden verilen bölümün doğrulanmış şarkısını seçer.
 * Birden fazla tema olup bölüm aralığı eşleşmiyorsa `null` döner.
 */
export function pickJikanThemeForEpisode(entries: unknown, episode: number): VerifiedSong | null {
  if (!Array.isArray(entries) || !Number.isInteger(episode) || episode < 1) return null;
  const parsed = entries
    .map((raw) => {
      const value =
        typeof raw === "string"
          ? raw
          : raw && typeof raw === "object"
            ? (raw as { theme?: unknown }).theme
            : null;
      return parseJikanThemeEntry(value);
    })
    .filter((item): item is ParsedJikanTheme => item !== null);

  if (parsed.length === 0) return null;

  const anyExplicitRange = parsed.some((item) => Boolean(item.episodesText));
  const exactMatches = new Map<string, ParsedJikanTheme>();

  for (const item of parsed) {
    if (item.episodesText && parseEpisodeRange(item.episodesText, episode)) {
      const key = `${item.title.toLowerCase()}::${(item.artist ?? "").toLowerCase()}`;
      exactMatches.set(key, item);
    }
  }

  if (exactMatches.size === 1) {
    const match = Array.from(exactMatches.values())[0]!;
    return {
      title: match.title,
      artist: match.artist,
      album: null,
      source: "jikan",
      verified: true,
    };
  }
  if (exactMatches.size > 1) return null;

  if (!anyExplicitRange && parsed.length === 1) {
    const only = parsed[0]!;
    return {
      title: only.title,
      artist: only.artist,
      album: null,
      source: "jikan",
      verified: true,
    };
  }
  return null;
}

/**
 * Aktif intro veya outro aralığını ve bitişe yaklaştıkça kademeli kararma değerini döndürür.
 * Yalnızca tanımlanmış aralık içinde aktiftir; aralık dışında `null` döner.
 */
export function getActiveSegment(
  intro: TimeSegment | null,
  outro: TimeSegment | null,
  currentTime: number,
): ActiveSegment | null {
  if (!Number.isFinite(currentTime)) return null;

  const candidates: { kind: SegmentKind; seg: TimeSegment | null; label: string }[] = [
    { kind: "intro", seg: intro, label: "Intro’yu Atla" },
    { kind: "outro", seg: outro, label: "Outro’yu Atla" },
  ];

  for (const candidate of candidates) {
    const seg = candidate.seg;
    if (!seg || !Number.isFinite(seg.start) || !Number.isFinite(seg.end)) continue;
    const span = seg.end - seg.start;
    if (span < 3) continue;
    if (currentTime < seg.start || currentTime >= seg.end) continue;

    // Kararma penceresi segment süresine orantılı, doğal bir bitiş eğrisiyle hesaplanır.
    const fadeWindow = Math.min(8, Math.max(2, span * 0.2));
    const raw = (currentTime - (seg.end - fadeWindow)) / fadeWindow;
    const clamped = Math.min(1, Math.max(0, raw));
    const eased = clamped * clamped * (3 - 2 * clamped);

    return {
      kind: candidate.kind,
      start: seg.start,
      end: seg.end,
      label: candidate.label,
      fadeDarkness: eased,
    };
  }

  return null;
}

/**
 * Aktif segmentle eşleşen doğrulanmış şarkıyı döndürür. Segment dışındaysa veya doğrulanmış
 * bilgi yoksa `null` döner (asla boş kart veya tahminî bilgi üretmez).
 */
export function getActiveVerifiedSong(
  activeKind: SegmentKind | null,
  introSong: VerifiedSong | null,
  outroSong: VerifiedSong | null,
): VerifiedSong | null {
  const candidate =
    activeKind === "intro" ? introSong : activeKind === "outro" ? outroSong : null;
  if (!candidate || !candidate.verified || !candidate.title.trim()) return null;
  return candidate;
}

/**
 * Sayfa kaydırılırken oynatıcının `fixed` konumunu hesaplar.
 * - Kısa yatay mobil ekranlarda yapışkan mod kapatılır (video tüm ekranı kaplamasın).
 * - Üst başlığın gerçek alt kenarına `gap` ekleyerek çakışmayı sıfırlar.
 */
export function computeDockedPlayerRect({
  slotRect,
  headerBottom,
  viewportWidth,
  viewportHeight,
  gap = 8,
}: DockedRectInput): DockedRectOutput {
  const safeGap = Math.max(0, gap);
  const safeHeaderBottom = Math.max(0, headerBottom);
  const stickyTop = Math.round(safeHeaderBottom + safeGap);
  const allowSticky = viewportHeight > SHORT_VIEWPORT_MAX_H;
  const stuck = allowSticky && slotRect.top <= stickyTop;

  const width = Math.max(0, Math.min(Math.round(slotRect.width), Math.round(viewportWidth)));
  const left = Math.max(0, Math.min(Math.round(slotRect.left), Math.max(0, Math.round(viewportWidth - width))));
  const height = Math.max(0, Math.round(slotRect.height));
  const top = stuck ? stickyTop : Math.round(slotRect.top);

  return { top, left, width, height, stuck };
}
