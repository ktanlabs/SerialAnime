/**
 * Oynatıcı akış önbelleği (istemci).
 *
 * Sunucu `player_stream_cache` tablosunu zaten tutuyor; ancak her bölüme girişte imzalı medya
 * adresleri yeniden isteniyor ve kaynak arama mesajı tekrar görünüyordu. Bu önbellek, aynı
 * bölümün kaynaklarını sekme oturumu boyunca saklar: geri dönüşte ve bileşen yeniden
 * bağlandığında ağ isteği yapılmaz. Süresi dolmuş ya da imzası bitmek üzere olan kayıt kullanılmaz.
 */

export interface ClientSource {
  url: string;
  type: "hls" | "file";
  quality: string | null;
  server: string | null;
}

export interface ClientSubtitle {
  url: string;
  label: string;
  lang: string;
}

export interface ClientStream {
  provider: string | null;
  sources: ClientSource[];
  subtitles: ClientSubtitle[];
  /** Yabancı dilli yedek kaynak: altyazı öne çıkarılır. */
  foreign?: boolean;
  expiresAt: string;
}

const PREFIX = "serialanime.player.stream.v1";
/** İmzalı medya adresleri 6 saat geçerli; son 2 dakikada yenilenir. */
const SAFETY_MARGIN_MS = 2 * 60_000;

function key(animeId: number, episode: number): string {
  return `${PREFIX}:${animeId}:${episode}`;
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function readClientStream(animeId: number, episode: number): ClientStream | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(key(animeId, episode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ClientStream>;
    if (!Array.isArray(parsed.sources) || parsed.sources.length === 0) return null;
    const expiresAt = typeof parsed.expiresAt === "string" ? Date.parse(parsed.expiresAt) : NaN;
    if (!Number.isFinite(expiresAt) || expiresAt < Date.now() + SAFETY_MARGIN_MS) {
      store.removeItem(key(animeId, episode));
      return null;
    }
    return {
      provider: typeof parsed.provider === "string" ? parsed.provider : null,
      sources: parsed.sources as ClientSource[],
      subtitles: Array.isArray(parsed.subtitles) ? (parsed.subtitles as ClientSubtitle[]) : [],
      foreign: parsed.foreign === true,
      expiresAt: parsed.expiresAt as string,
    };
  } catch {
    return null;
  }
}

export function writeClientStream(animeId: number, episode: number, stream: ClientStream): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(key(animeId, episode), JSON.stringify(stream));
  } catch {
    /* depolama dolu/kapalıysa oynatma yine çalışır */
  }
}

export function clearClientStream(animeId: number, episode: number): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(key(animeId, episode));
  } catch {
    /* yoksay */
  }
}
