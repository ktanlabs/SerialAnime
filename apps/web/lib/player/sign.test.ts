import { afterEach, describe, expect, it, vi } from "vitest";

import { mediaPath, signMediaUrl, verifyMediaToken } from "./sign";

/**
 * Medya proxy'si: upstream adresi yalnızca sunucunun imzaladığı token'la geçilir.
 * Bozulmuş/başka adrese çevrilmiş token reddedilmeli; süre dolunca geçersiz olmalı.
 */

const UPSTREAM = "https://cdn.example/anime/1/bolum-1/1080.m3u8";

afterEach(() => {
  vi.useRealTimers();
});

describe("signMediaUrl / verifyMediaToken", () => {
  it("imzalanan adresi referer'ıyla geri okur", () => {
    const token = signMediaUrl(UPSTREAM, "https://hoster.example");
    expect(verifyMediaToken(token)).toEqual({ u: UPSTREAM, r: "https://hoster.example", e: expect.any(Number) });
  });

  it("referer yoksa null döner", () => {
    expect(verifyMediaToken(signMediaUrl(UPSTREAM, null))?.r).toBeNull();
  });

  it("imzası bozulmuş token'ı reddeder", () => {
    const token = signMediaUrl(UPSTREAM, null);
    const [payload, mac] = token.split(".") as [string, string];
    expect(verifyMediaToken(`${payload}.${mac.slice(0, -2)}xx`)).toBeNull();
    expect(verifyMediaToken(`${payload}x.${mac}`)).toBeNull();
  });

  it("başka kaynağa yönlendirilmiş gövdeyi kabul etmez", () => {
    // Saldırgan kendi adresini yazıp imzayı taşıyamaz.
    const forged = Buffer.from(
      JSON.stringify({ u: "https://evil.example/x.m3u8", r: null, e: Date.now() + 60_000 }),
    ).toString("base64url");
    const token = signMediaUrl(UPSTREAM, null);
    const mac = token.slice(token.lastIndexOf(".") + 1);
    expect(verifyMediaToken(`${forged}.${mac}`)).toBeNull();
  });

  it("altı saat sonra süresi dolar", () => {
    vi.useFakeTimers();
    const token = signMediaUrl(UPSTREAM, null);
    expect(verifyMediaToken(token)).not.toBeNull();
    vi.setSystemTime(Date.now() + 6 * 60 * 60_000 + 1000);
    expect(verifyMediaToken(token)).toBeNull();
  });

  it("http dışı protokolleri reddeder", () => {
    expect(verifyMediaToken(signMediaUrl("ftp://cdn.example/a.m3u8", null))).toBeNull();
    expect(verifyMediaToken(signMediaUrl("javascript:alert(1)", null))).toBeNull();
  });

  it("boş ve biçimsiz token'ları reddeder", () => {
    expect(verifyMediaToken(null)).toBeNull();
    expect(verifyMediaToken("")).toBeNull();
    expect(verifyMediaToken("sadecegovde")).toBeNull();
    expect(verifyMediaToken(".imza")).toBeNull();
    expect(verifyMediaToken("govde.")).toBeNull();
  });
});

describe("mediaPath", () => {
  it("imzalı token'ı sorgu parametresi olarak kodlar", () => {
    const path = mediaPath(UPSTREAM, "https://hoster.example");
    expect(path.startsWith("/api/player/media?t=")).toBe(true);

    const token = decodeURIComponent(path.slice("/api/player/media?t=".length));
    expect(verifyMediaToken(token)).toMatchObject({ u: UPSTREAM, r: "https://hoster.example" });
  });
});
