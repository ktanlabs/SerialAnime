import { describe, expect, it } from "vitest";

import { verifyToken } from "./token";

/**
 * Worker tarafındaki token doğrulayıcı: Next.js'in imzaladığı token'a güvenin tek kuralı.
 * Testler token'ı Web Crypto ile üretiyor (Worker ile aynı ortam), farklı sır, bozulmuş imza,
 * değiştirilmiş gövde ve süre aşımı reddedilmeli.
 */

const SECRET = "test-secret-32-bytes-long-123456";

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(payload: unknown, secret = SECRET): Promise<string> {
  const body = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return `${body}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

const future = () => Math.floor(Date.now() / 1000) + 60;
const past = () => Math.floor(Date.now() / 1000) - 1;

describe("verifyToken", () => {
  it("geçerli token'ın gövdesini döndürür", async () => {
    const token = await sign({ sub: "user_1", scope: "presence", exp: future() });
    expect(await verifyToken(token, SECRET)).toEqual({ sub: "user_1", scope: "presence", exp: expect.any(Number) });
  });

  it("oda bilgisini korur", async () => {
    const token = await sign({ sub: "user_1", scope: "chat", room: "42", exp: future() });
    expect((await verifyToken(token, SECRET))?.room).toBe("42");
  });

  it("başka sırla imzalanmış token'ı reddeder", async () => {
    const token = await sign({ sub: "user_1", scope: "presence", exp: future() }, "baska-sir-32-bytes-long-1234567890");
    expect(await verifyToken(token, SECRET)).toBeNull();
  });

  it("gövdesi değiştirilmiş token'ı reddeder", async () => {
    const token = await sign({ sub: "user_1", scope: "presence", exp: future() });
    const [body, signature] = token.split(".") as [string, string];
    const forged = bytesToBase64Url(
      new TextEncoder().encode(JSON.stringify({ sub: "admin", scope: "presence", exp: future() })),
    );
    expect(await verifyToken(`${forged}.${signature}`, SECRET)).toBeNull();
    expect(await verifyToken(`${body}.${signature}`, SECRET)).not.toBeNull();
  });

  it("süresi dolmuş token'ı reddeder", async () => {
    const token = await sign({ sub: "user_1", scope: "presence", exp: past() });
    expect(await verifyToken(token, SECRET)).toBeNull();
  });

  it("eksik alanlı gövdeyi reddeder", async () => {
    expect(await verifyToken(await sign({ scope: "presence", exp: future() }), SECRET)).toBeNull();
    expect(await verifyToken(await sign({ sub: "user_1", exp: future() }), SECRET)).toBeNull();
    expect(await verifyToken(await sign({ sub: "user_1", scope: "presence" }), SECRET)).toBeNull();
    expect(await verifyToken(await sign("metin", SECRET), SECRET)).toBeNull();
  });

  it("bozuk biçimleri reddeder", async () => {
    expect(await verifyToken("", SECRET)).toBeNull();
    expect(await verifyToken("tekparca", SECRET)).toBeNull();
    expect(await verifyToken("a.b.c", SECRET)).toBeNull();
    expect(await verifyToken("gecersiz.@@@@", SECRET)).toBeNull();
  });
});
