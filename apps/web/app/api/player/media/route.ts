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
const UPSTREAM_TIMEOUT_MS = 20_000;
const UPSTREAM_ATTEMPTS = 2;
const PLAYLIST_MAX_BYTES = 4 * 1024 * 1024;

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

  // Kaynak sunucular ara sıra boş yanıt/5xx veriyor; tek seferlik hata oynatmayı düşürmesin.
  let upstream: Response | null = null;
  for (let attempt = 1; attempt <= UPSTREAM_ATTEMPTS; attempt += 1) {
    try {
      upstream = await fetch(claims.u, {
        headers,
        cache: "no-store",
        redirect: "follow",
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch {
      upstream = null;
    }
    const retryable = upstream === null || upstream.status >= 500;
    if (!retryable || attempt === UPSTREAM_ATTEMPTS) break;
    await new Promise((resolve) => setTimeout(resolve, 400));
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
        "cache-control": "no-store",
        "access-control-allow-origin": "*",
      },
    });
  }

  const responseHeaders = new Headers();
  for (const key of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const value = upstream.headers.get(key);
    if (value) responseHeaders.set(key, value);
  }
  responseHeaders.set("cache-control", "private, max-age=300");

  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
