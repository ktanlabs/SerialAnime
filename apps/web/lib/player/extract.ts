import "server-only";

/**
 * Arşiv linklerini doğrudan oynatılabilir adrese çevirir.
 *
 * Arşiv, üçüncü taraf sayfalarının (Sibnet, Uqload) embed adreslerini saklar; bu sayfalar
 * iframe içinde reklamla açılır. Kendi oynatıcımızın kullanabilmesi için doğrudan mp4/m3u8
 * adresini çıkarıyoruz:
 *
 *  - Sibnet: `shell.php?videoid=<id>` sayfası `src: "/v/<hash>/<id>.mp4"` taşır. Bu adres yalnızca
 *    sibnet Referer'ıyla açılır; yönlendirmeleri elle izleyip Referer istemeyen CDN adresine iniyoruz.
 *  - Uqload: embed sayfasındaki JW Player yapılandırması P.A.C.K.E.R. ile paketlidir; paketi
 *    çalıştırmadan (eval yok) açıp m3u8 adresini alıyoruz.
 *
 * Kalan sağlayıcılar (GDrive, VK, OK.ru, Mail.ru...) tarayıcıdan doğrudan akıtılamıyor; onlar
 * oynatıcıda "yeni sekmede aç" bağlantısı olarak sunulur.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const TIMEOUT_MS = 9_000;
const MAX_REDIRECTS = 5;

/** Kendi oynatıcımızda açılabilen sağlayıcılar, öncelik sırasıyla. */
export const RESOLVABLE_PLAYERS = ["SIBNET", "UQLOAD"] as const;

export interface PlayableSource {
  /** Doğrudan video adresi (mp4 veya m3u8). */
  url: string;
  /** Kaynak sunucunun istediği Referer (medya proxy'si ekler). */
  referer: string | null;
  type: "hls" | "file";
}

function streamType(url: string): "hls" | "file" {
  return /\.m3u8(\?|#|$)/i.test(url) ? "hls" : "file";
}

async function fetchText(url: string, headers: Record<string, string>): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": USER_AGENT, ...headers },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ Sibnet */

function sibnetId(url: string): string | null {
  const match = /(?:videoid=|\/video)(\d{4,12})/.exec(url);
  return match?.[1] ?? null;
}

export async function extractSibnet(url: string): Promise<PlayableSource | null> {
  const id = sibnetId(url);
  if (!id) return null;

  const shell = `https://video.sibnet.ru/shell.php?videoid=${id}`;
  const html = await fetchText(shell, {});
  if (!html) return null;

  const match = /src:\s*"(\/v\/[^"]+\.mp4)"/.exec(html);
  if (!match?.[1]) return null;

  let target = `https://video.sibnet.ru${match[1]}`;
  for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
    let response: Response | null = null;
    try {
      response = await fetch(target, {
        method: "GET",
        headers: { "user-agent": USER_AGENT, referer: shell, range: "bytes=0-0" },
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return null;
    }

    // Gövdeyi kullanmıyoruz; bağlantıyı serbest bırak.
    void response.body?.cancel().catch(() => undefined);

    const location = response.headers.get("location");
    if (!location) break;

    try {
      target = new URL(location, target).toString();
    } catch {
      break;
    }
    // İlk yönlendirme CDN'e gidiyor: sonraki adres zaten Referer istemiyor.
    if (new URL(target).hostname !== "video.sibnet.ru") break;
  }

  if (!/^https?:\/\//i.test(target)) return null;
  return { url: target, referer: null, type: streamType(target) };
}

/* ------------------------------------------------------------------ Uqload */

function uqloadId(url: string): string | null {
  const match = /uqload\.[a-z]+\/embed-([a-z0-9]+)\.html/i.exec(url);
  return match?.[1] ?? null;
}

/** Dean Edwards P.A.C.K.E.R. paketini kod çalıştırmadan açar. */
function unpackPacker(html: string): string | null {
  const call = /eval\(function\(p,a,c,k,e,d\)\{.*?\}\((.*)\)\)\s*<\/script>/s.exec(html);
  const rest = call?.[1];
  if (!rest) return null;

  const payloadMatch = /^'((?:\\.|[^'\\])*)'/.exec(rest);
  if (!payloadMatch?.[1]) return null;

  const after = rest.slice(payloadMatch[0].length);
  const numbers = /^,\s*(\d+)\s*,\s*(\d+)\s*,\s*/.exec(after);
  if (!numbers?.[1] || !numbers[2]) return null;

  const radix = Number(numbers[1]);
  let count = Number(numbers[2]);

  const keywordsMatch = /^'((?:\\.|[^'\\])*)'/.exec(after.slice(numbers[0].length));
  if (!keywordsMatch?.[1]) return null;

  const unescape = (value: string) => value.replace(/\\(.)/g, "$1");
  let payload = unescape(payloadMatch[1]);
  const keywords = unescape(keywordsMatch[1]).split("|");

  while (count >= 0) {
    const word = keywords[count];
    if (word) payload = payload.replace(new RegExp(`\\b${count.toString(radix)}\\b`, "g"), word);
    count -= 1;
  }

  return payload;
}

export async function extractUqload(url: string): Promise<PlayableSource | null> {
  const id = uqloadId(url);
  if (!id) return null;

  const html = await fetchText(`https://uqload.com/embed-${id}.html`, { referer: "https://uqload.com/" });
  if (!html) return null;

  const unpacked = unpackPacker(html) ?? html;
  const source =
    /sources:\s*\[\s*\{\s*file:\s*["']([^"']+)["']/i.exec(unpacked)?.[1] ??
    /file:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/i.exec(unpacked)?.[1] ??
    null;
  if (!source) return null;

  return { url: source, referer: "https://uqload.com/", type: streamType(source) };
}

/* --------------------------------------------------------------------- seçim */

/** Arşiv linkini oynatılabilir kaynağa çevirir; çevrilemiyorsa `null`. */
export async function extractLink(link: { player: string; url: string }): Promise<PlayableSource | null> {
  const player = link.player.toUpperCase();
  if (player === "SIBNET") return extractSibnet(link.url);
  if (player === "UQLOAD") return extractUqload(link.url);

  // Zaten doğrudan dosya adresi olan linkler (nadir) olduğu gibi kullanılır.
  if (/\.(mp4|m3u8)(\?|#|$)/i.test(link.url)) {
    return { url: link.url, referer: null, type: streamType(link.url) };
  }
  return null;
}
