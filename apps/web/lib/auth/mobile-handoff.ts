import crypto from "node:crypto";

const SECRET = (process.env.BETTER_AUTH_SECRET ?? "") as string;
const TTL_SECONDS = 300;

function b64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64url(input: string): Buffer {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

export function createMobileHandoffToken(sessionToken: string): string {
  const payload = JSON.stringify({ st: sessionToken, exp: Math.floor(Date.now() / 1000) + TTL_SECONDS });
  const payloadB64 = b64url(payload);
  const sig = crypto.createHmac("sha256", SECRET).update(payloadB64).digest();
  return `${payloadB64}.${b64url(sig)}`;
}

export function verifyMobileHandoffToken(token: string): { sessionToken: string } | null {
  if (!token || !SECRET) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const payloadB64 = parts[0] as string;
  const sigB64 = parts[1] as string;
  const expected = crypto.createHmac("sha256", SECRET).update(payloadB64).digest();
  const provided = unb64url(sigB64);
  if (provided.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(provided, expected)) return null;
  let payload: { st?: string; exp?: number };
  try {
    payload = JSON.parse(unb64url(payloadB64).toString("utf8"));
  } catch {
    return null;
  }
  if (typeof payload.st !== "string" || typeof payload.exp !== "number") return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return { sessionToken: payload.st };
}