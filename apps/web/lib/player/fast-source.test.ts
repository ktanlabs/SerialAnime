import { describe, expect, it } from "vitest";

import { decodeWatchUrl, normalizeTitle, pickBestCandidate, titleScore } from "./fast-source";

const BASE = "https://anime-api.ewgsta.workers.dev";

/** `{id, src, ts, salt}` jetonunu API'nin ürettiği gibi base64'e çevirir. */
function token(payload: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64");
}

describe("normalizeTitle", () => {
  it("Türkçe ve aksanlı harfleri sadeleştirir", () => {
    expect(normalizeTitle("Şingeki no Kyojin")).toBe("singeki no kyojin");
    expect(normalizeTitle("Kaguya-sama: Love is War")).toBe("kaguya sama love is war");
    expect(normalizeTitle("  Çok   BOŞLUK  ")).toBe("cok bosluk");
  });
});

describe("titleScore", () => {
  it("aynı ada 1 verir", () => {
    expect(titleScore("Frieren", "frieren")).toBe(1);
  });

  it("biri diğerinin başlangıcıysa 0.8 verir", () => {
    expect(titleScore("Frieren", "Frieren: Beyond Journey's End")).toBe(0.8);
  });

  it("ortak sözcük oranına göre ara puan verir", () => {
    const score = titleScore("Sousou no Frieren", "Sousou Frieren");
    expect(score).toBeGreaterThan(0.3);
    expect(score).toBeLessThan(0.8);
  });

  it("alakasız adda 0 verir", () => {
    expect(titleScore("Naruto", "One Piece")).toBe(0);
  });
});

describe("pickBestCandidate", () => {
  it("en yüksek puanlı adayı seçer", () => {
    const best = pickBestCandidate(
      ["Frieren"],
      [
        { slug: "one-piece", title: "One Piece", score: 0 },
        { slug: "frieren", title: "Frieren", score: 0 },
        { slug: "frieren-2", title: "Frieren 2. Sezon", score: 0 },
      ],
    );
    expect(best?.slug).toBe("frieren");
    expect(best?.score).toBe(1);
  });

  it("eşiğin altında kalan adayı seçmez", () => {
    expect(pickBestCandidate(["Naruto"], [{ slug: "one-piece", title: "One Piece", score: 0 }])).toBeNull();
  });

  it("aday yoksa null döner", () => {
    expect(pickBestCandidate(["Frieren"], [])).toBeNull();
  });
});

describe("decodeWatchUrl", () => {
  const watch = (payload: Record<string, unknown>) => `${BASE}/watch/${token(payload)}`;

  it("backblaze kaynağını doğrudan oynatılabilir adrese çevirir", () => {
    const source = decodeWatchUrl(
      `/watch/${token({ id: "66b407d408a7b13eac9e7f82", src: "backblaze", ts: 1, salt: "x" })}`,
      BASE,
    );
    expect(source?.type).toBe("file");
    expect(source?.server).toBe("weeb (CDN)");
    expect(source?.url.startsWith(`${BASE}/watch/`)).toBe(true);
  });

  it("imza alanlarına bakmaz: ts/salt değişse de adres üretir", () => {
    const source = decodeWatchUrl(
      watch({ id: "66b407d408a7b13eac9e7f82", src: "backblaze", ts: 0, salt: "zz" }),
      BASE,
    );
    expect(source).not.toBeNull();
  });

  it("diğer kaynakları (403 dönen yansımalar) reddeder", () => {
    expect(decodeWatchUrl(watch({ id: "66b407d408a7b13eac9e7f82", src: "w1" }), BASE)).toBeNull();
  });

  it("başka alan adındaki adresi reddeder", () => {
    expect(
      decodeWatchUrl(`https://kotu.example/watch/${token({ id: "66b407d408a7b13eac9e7f82", src: "backblaze" })}`, BASE),
    ).toBeNull();
  });

  it("çözülemeyen jetonu reddeder", () => {
    expect(decodeWatchUrl(`${BASE}/watch/bozuk-jeton`, BASE)).toBeNull();
  });
});
