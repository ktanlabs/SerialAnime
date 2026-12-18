import { mediaPath, verifyMediaToken } from "@/lib/player/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Parça aktarımı varsayılan süre sınırını aşarsa Vercel fonksiyonu ortada kesiyor ve tarayıcı 502
export const maxDuration = 60;

/**
 * İmzalı medya proxy'si. İki iş yapar:
 *  1. m3u8 listelerindeki her adresi (parça, alt liste, anahtar, init segmenti) kendi imzalı
 *     yolumuzdan geçecek şekilde yeniden yazar.
 *  2. Parçaları kaynak sunucunun beklediği Referer ile çeker ve Range başlığını koruyarak aktarır.
 *
 * Bu yüzden kaynak sunucuların CORS/Referer kısıtları tarayıcıyı bağlamaz.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const UPSTREAM_TIMEOUT_MS = 12_000;
const UPSTREAM_ATTEMPTS = 2;
const PLAYLIST_MAX_BYTES = 4 * 1024 * 1024;

/**
 * Küçük parçalar (çoğu HLS segmenti) sıcak fonksiyon örneğinde bellekte tutulur: kullanıcı geri
 * sardığında aynı segment upstream'den ikinci kez çekilmez, oynatma takılmaz.
 */
const MEMORY_CACHE_MAX_ENTRY = 1024 * 1024;
const MEMORY_CACHE_LIMIT = 24 * 1024 * 1024;
interface CachedMedia {
  status: number;
  headers: Record<string, string>;
  body: ArrayBuffer;
}

const memoryCache = new Map<string, CachedMedia>();
let memoryCacheBytes = 0;

function memoryGet(key: string): CachedMedia | undefined {
  const hit = memoryCache.get(key);
  if (!hit) return undefined;
  // LRU: son kullanılan sona taşınır.
  memoryCache.delete(key);
  memoryCache.set(key, hit);
  return hit;
}

function memorySet(key: string, value: CachedMedia): void {
  if (value.body.byteLength > MEMORY_CACHE_MAX_ENTRY) return;
  const existing = memoryCache.get(key);
  if (existing) {
    memoryCacheBytes -= existing.body.byteLength;
    memoryCache.delete(key);
  }
  memoryCache.set(key, value);
  memoryCacheBytes += value.body.byteLength;
  while (memoryCacheBytes > MEMORY_CACHE_LIMIT) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    const dropped = memoryCache.get(oldest);
    memoryCache.delete(oldest);
    memoryCacheBytes -= dropped?.body.byteLength ?? 0;
  }
}

/** Yanıt gövdesini istemciye beklemeden akıtırken arka planda küçük parçayı önbelleğe alır. */
function cacheStreamInBackground(
  key: string,
  status: number,
  headers: Record<string, string>,
  stream: ReadableStream<Uint8Array>,
): void {
  const reader = stream.getReader();
  void (async () => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > MEMORY_CACHE_MAX_ENTRY) {
          await reader.cancel().catch(() => undefined);
          return;
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      memorySet(key, { status, headers, body: merged.buffer });
    } catch {
      await reader.cancel().catch(() => undefined);
    }
  })();
}

function isPlaylist(contentType: string, upstreamUrl: string): boolean {
  return /mpegurl/i.test(contentType) || /\.m3u8(\?|#|$)/i.test(upstreamUrl);
}

/** Göreli adresi mutlaklaştırıp imzalı proxy yoluna çevirir. */
function proxied(raw: string, baseUrl: string, referer: string | null): string {
  let absolute: string;
  try {
    absolute = new URL(raw, baseUrl).toString();
  } catch {
    return raw;
  }
  if (!/^https?:/i.test(absolute)) return raw;
  return mediaPath(absolute, referer);
}

function rewritePlaylist(text: string, baseUrl: string, referer: string | null): string {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        // #EXT-X-KEY / #EXT-X-MAP / #EXT-X-MEDIA / #EXT-X-I-FRAME-STREAM-INF → URI="..."
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => `URI="${proxied(uri, baseUrl, referer)}"`);
      }
      return proxied(trimmed, baseUrl, referer);
    })
    .join("\n");
}

export async function GET(request: Request) {
  const claims = verifyMediaToken(new URL(request.url).searchParams.get("t"));
  if (!claims) return new Response("geçersiz imza", { status: 403 });

  const headers: Record<string, string> = { "user-agent": USER_AGENT, accept: "*/*" };
  if (claims.r) {
    headers.referer = claims.r;
    try {
      headers.origin = new URL(claims.r).origin;
    } catch {
      /* referer geçersizse yalnızca referer gönderilir */
    }
  }
  const range = request.headers.get("range");
  if (range) headers.range = range;

  // Aynı parça/istek daha önce çekildiyse upstream'e gitmeden (ve ağ hatası riski olmadan) dön.
  const cacheKey = `${claims.u}|${range ?? ""}`;
  const cached = memoryGet(cacheKey);
  if (cached) {
    const cachedHeaders = new Headers(cached.headers);
    return new Response(cached.body, { status: cached.status, headers: cachedHeaders });
  }

  // Kaynak sunucular ara sıra boş yanıt/5xx veriyor; tek seferlik hata oynatmayı düşürmesin.
  let upstream: Response | null = null;
  for (let attempt = 1; attempt <= UPSTREAM_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    try {
      upstream = await fetch(claims.u, {
        headers,
        cache: "no-store",
        redirect: "follow",
        signal: controller.signal,
      });
    } catch {
      upstream = null;
    } finally {
      // Zaman aşımı yalnızca yanıt başlıklarını bekler. Gövde akarken zamanlayıcı kapatılmazsa
      // uzun videolar 12. saniyede kesilir ve oynatıcı donar.
      clearTimeout(timeout);
    }
    const retryable =
      upstream === null ||
      upstream.status === 408 ||
      upstream.status === 429 ||
      upstream.status >= 500;
    if (!retryable || attempt === UPSTREAM_ATTEMPTS) break;
    // Kısa artan bekleme: anlık 5xx/ağ hatalarında oynatma düşmesin.
    await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
  }
  if (!upstream) return new Response("kaynağa ulaşılamadı", { status: 502 });
  if (!upstream.ok && upstream.status !== 206) {
    return new Response(`kaynak hatası (${upstream.status})`, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") ?? "";

  if (!range && isPlaylist(contentType, claims.u)) {
    const buffer = await upstream.arrayBuffer().catch(() => null);
    if (!buffer || buffer.byteLength > PLAYLIST_MAX_BYTES) return new Response("liste okunamadı", { status: 502 });
    const text = new TextDecoder().decode(buffer);
    if (!text.trimStart().startsWith("#EXTM3U")) {
      // Yanlış sınıflandırma: ham içeriği olduğu gibi geçir.
      return new Response(buffer, {
        headers: { "content-type": contentType || "application/octet-stream", "cache-control": "no-store" },
      });
    }
    return new Response(rewritePlaylist(text, claims.u, claims.r), {
      headers: {
        "content-type": "application/vnd.apple.mpegurl",
        // VOD listesi statiktir: kısa CDN önbelleği sitenin yükünü ciddi azaltır.
        "cache-control": "public, max-age=10, s-maxage=60",
        "access-control-allow-origin": "*",
      },
    });
  }

  const responseHeaders = new Headers();
  for (const key of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const value = upstream.headers.get(key);
    if (value) responseHeaders.set(key, value);
  }
  // Parçalar değişmez: tarayıcı bir saat, CDN bir gün önbelleğe alabilir (imza URL'de gömülü).
  responseHeaders.set("cache-control", "public, max-age=3600, s-maxage=86400");

  const body = upstream.body;
  if (!body) return new Response(null, { status: upstream.status, headers: responseHeaders });

  const length = Number(upstream.headers.get("content-length") ?? "0");
  if (length > 0 && length <= MEMORY_CACHE_MAX_ENTRY) {
    // İstemci ilk baytı beklemeden görmeli: gövdeyi akıt, önbelleği arka planda doldur.
    const [toClient, toCache] = body.tee();
    const headerRecord: Record<string, string> = {};
    responseHeaders.forEach((value, key) => {
      headerRecord[key] = value;
    });
    cacheStreamInBackground(cacheKey, upstream.status, headerRecord, toCache);
    return new Response(toClient, { status: upstream.status, headers: responseHeaders });
  }

  return new Response(body, { status: upstream.status, headers: responseHeaders });
}
