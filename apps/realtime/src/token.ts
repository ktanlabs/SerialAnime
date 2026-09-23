/**
 * Bağlantı token'ı doğrulama. Next.js (`apps/web/lib/realtime/token.ts`) HMAC-SHA256 imzalı, kısa
 * ömürlü bir token üretir; Worker burada aynı sırla doğrular. İmza uyuşmuyorsa ya da süresi
 * dolmuşsa bağlantı reddedilir — Worker, kullanıcı kimliğini KENDİSİ üretmez, yalnızca Next.js'in
 * imzaladığına güvenir.
 *
 * Biçim: `<base64url(payload)>.<base64url(hmac)>`  payload = `{ sub, scope, room?, exp }`
 */

export interface TokenPayload {
  /** Kullanıcı kimliği. */
  sub: string;
  /** "presence" | "chat" | "watch" — bu bağlantının hangi Durable Object'e gideceği. */
  scope: string;
  /** Sohbet/oda kimliği (scope "chat" veya "watch" ise zorunlu). */
  room?: string;
  /** Unix saniye; bu andan sonra token geçersiz. */
  exp: number;
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "verify",
  ]);
}

export async function verifyToken(token: string, secret: string): Promise<TokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadPart, sigPart] = parts as [string, string];

  try {
    const key = await hmacKey(secret);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBytes(sigPart),
      new TextEncoder().encode(payloadPart),
    );
    if (!valid) return null;

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadPart))) as TokenPayload;
    if (typeof payload.sub !== "string" || typeof payload.scope !== "string" || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export { bytesToBase64Url };
