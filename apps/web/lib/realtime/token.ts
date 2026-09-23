import "server-only";

/**
 * Realtime Worker'a bağlanmak için kısa ömürlü, HMAC-SHA256 imzalı token üretir.
 * Worker tarafındaki doğrulayıcının (apps/realtime/src/token.ts) BİREBİR aynısı — iki taraf
 * `REALTIME_TOKEN_SECRET` ortam değişkenini paylaşır. Web Crypto kullanılır (Node ve Workers'ta ortak).
 */

const TOKEN_TTL_SECONDS = 120;

export interface RealtimeTokenPayload {
  sub: string;
  scope: "presence" | "chat" | "watch";
  room?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
}

/** `null` döner: `REALTIME_TOKEN_SECRET` tanımlı değilse (realtime henüz yapılandırılmamış). */
export async function mintRealtimeToken(payload: RealtimeTokenPayload): Promise<string | null> {
  const secret = process.env.REALTIME_TOKEN_SECRET;
  if (!secret) return null;

  const body = JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS });
  const payloadPart = bytesToBase64Url(new TextEncoder().encode(body));

  const key = await hmacKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadPart));
  const sigPart = bytesToBase64Url(new Uint8Array(signature));

  return `${payloadPart}.${sigPart}`;
}
