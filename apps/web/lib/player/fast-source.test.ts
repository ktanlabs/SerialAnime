import { describe, expect, it } from "vitest";

import {
  decodeWatchUrl,
  matchCatalog,
  normalizeTitle,
  pickBestCandidate,
  searchQueries,
  seasonOf,
  titleScore,
} from "./fast-source";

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

describe("seasonOf", () => {
  it("İngilizce ve Türkçe sezon işaretini okur", () => {
    expect(seasonOf("Dandadan 3rd Season")).toBe(3);
    expect(seasonOf("One Piece Season 2")).toBe(2);
    expect(seasonOf("Jujutsu Kaisen 2. Sezon")).toBe(2);
  });

  it("sezon işareti yoksa null döner", () => {
    expect(seasonOf("Frieren: Beyond Journey’s End")).toBeNull();
  });
});

describe("searchQueries", () => {
  it("kıvrık kesme yüzünden boş dönen başlık için kısa sorgu üretir", () => {
    // Ölçüldü: bu başlıkla API boş liste dönüyor, "Frieren" ise seriyi buluyor.
    const queries = searchQueries(["Frieren: Beyond Journey’s End"]).map((item) => item.query);
    expect(queries).toContain("Frieren");
  });

  it("aynı başlığı iki kez aramaz", () => {
    const queries = searchQueries(["Dandadan 3rd Season", "Dandadan 3rd Season"]);
    const keys = queries.map((item) => item.query.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("sezon sorgusuna sezon numarasını yazar", () => {
    const queries = searchQueries(["Dandadan 3rd Season"]);
    expect(queries).toContainEqual({ query: "Dandadan", season: 3 });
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

describe("matchCatalog", () => {
  const catalog = [
    { slug: "dandadan", title: "Dandadan" },
    { slug: "dandadan-3", title: "Dandadan 3. Sezon" },
    { slug: "howl", title: "Howl's Moving Castle" },
  ];

  it("kıvrık kesme yüzünden aramada bulunamayan başlığı katalogdan bulur", () => {
    const found = matchCatalog(["Howl‘s Moving Castle"], catalog);
    expect(found[0]?.slug).toBe("howl");
  });

  it("farklı sezonun kaydını kabul etmez", () => {
    const found = matchCatalog(["Dandadan 3rd Season"], catalog);
    expect(found.map((item) => item.slug)).toEqual(["dandadan-3"]);
  });

  it("alakasız başlıkta boş liste döner", () => {
    expect(matchCatalog(["Naruto"], catalog)).toEqual([]);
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
