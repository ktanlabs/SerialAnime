import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Medya proxy'si açık bir vekile dönüşmesin diye upstream adresleri HMAC ile imzalanır:
 * yalnızca `/api/player/stream` üretir, `/api/player/media` doğrular.
 *
 * `PLAYER_SECRET` verilmezse oturum sırrı, o da yoksa süreç başına rastgele bir anahtar kullanılır
 * (son durumda çok örnekli dağıtımda imza başka örnekte doğrulanamaz; üretimde `PLAYER_SECRET` verin).
 */

const TOKEN_TTL_MS = 6 * 60 * 60_000;

export interface MediaClaims {
  /** Upstream (kaynak sunucu) adresi. */
  u: string;
  /** Kaynak sunucunun beklediği Referer. */
  r: string | null;
  /** Bitiş zamanı (ms). */
  e: number;
}

let cachedSecret: string | null = null;

function secret(): string {
  if (cachedSecret) return cachedSecret;
  cachedSecret =
    process.env.PLAYER_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    randomBytes(32).toString("hex");
  return cachedSecret;
}

export function signMediaUrl(upstream: string, referer: string | null): string {
  const claims: MediaClaims = { u: upstream, r: referer, e: Date.now() + TOKEN_TTL_MS };
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const mac = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${mac}`;
}

/** `/api/player/media?t=...` için imzalı yol. */
export function mediaPath(upstream: string, referer: string | null): string {
  return `/api/player/media?t=${encodeURIComponent(signMediaUrl(upstream, referer))}`;
}

export function verifyMediaToken(token: string | null): MediaClaims | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0 || dot === token.length - 1) return null;

  const payload = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const actual = Buffer.from(mac);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;

  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<MediaClaims>;
    if (typeof claims.u !== "string" || typeof claims.e !== "number" || claims.e < Date.now()) return null;
    const url = new URL(claims.u);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return { u: claims.u, r: typeof claims.r === "string" ? claims.r : null, e: claims.e };
  } catch {
    return null;
  }
}
