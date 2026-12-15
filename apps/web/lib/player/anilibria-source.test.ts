import { describe, expect, it } from "vitest";

import { anilibriaLabels, matchAnilibriaCandidates, pickHlsUrl } from "./anilibria-source";

describe("matchAnilibriaCandidates", () => {
  const releases = [
    { id: 9542, alias: "sousou-no-frieren", name: { main: "Провожающая в последний путь Фрирен", english: "Sousou no Frieren" } },
    { id: 9543, alias: "sousou-no-frieren-2nd-season", name: { main: "Провожающая в последний путь Фрирен 2", english: "Sousou no Frieren 2nd Season" } },
    { id: 10290, alias: "one-piece", name: { main: "Ван-Пис", english: "One Piece" } },
    { id: 1210, alias: "one-punch-man", name: { main: "Ванпанчмен", english: "One Punch Man" } },
    { id: 439, alias: "shingeki-no-bahamut-genesis", name: { main: "Ярость Багамута: Генезис", english: "Shingeki no Bahamut: Genesis" } },
  ];

  it("romanize takma ad üzerinden romaji başlığı bulur", () => {
    const found = matchAnilibriaCandidates(["Sousou no Frieren", "Frieren: Beyond Journey's End"], releases);
    expect(found[0]?.id).toBe(9542);
  });

  it("sezonsuz başlıkla 2. sezon kaydını eşleştirmez", () => {
    const found = matchAnilibriaCandidates(["Sousou no Frieren"], releases);
    expect(found.map((item) => item.id)).toEqual([9542]);
  });

  it("sezon işaretli başlık yalnızca aynı sezonla eşleşir", () => {
    expect(matchAnilibriaCandidates(["Sousou no Frieren 2nd Season"], releases)[0]?.id).toBe(9543);
    expect(matchAnilibriaCandidates(["Sousou no Frieren 3rd Season"], releases)).toEqual([]);
  });

  it("başka seriyi seçmez (Shingeki no Kyojin → Shingeki no Bahamut değil)", () => {
    expect(matchAnilibriaCandidates(["Shingeki no Kyojin"], releases)).toEqual([]);
  });

  it("bölgesel/copyright engelli kaydı atlar", () => {
    const blocked = [{ ...releases[2], id: 777, is_blocked_by_geo: true }];
    expect(matchAnilibriaCandidates(["One Piece"], blocked)).toEqual([]);
  });

  it("One Piece'te One Punch Man yerine doğru kaydı seçer", () => {
    expect(matchAnilibriaCandidates(["One Piece"], releases)[0]?.id).toBe(10290);
  });
});

describe("anilibriaLabels", () => {
  it("İngilizce ad ve takma adı üretir", () => {
    expect(anilibriaLabels({ alias: "kimetsu-no-yaiba", name: { english: "Kimetsu no Yaiba", main: "Клинок" } })).toEqual([
      "Kimetsu no Yaiba",
      "Клинок",
      "kimetsu no yaiba",
    ]);
  });
});

describe("pickHlsUrl", () => {
  it("en yüksek çözünürlüğü seçer", () => {
    const picked = pickHlsUrl({ hls_480: "https://cache.libria.fun/a/480.m3u8", hls_720: "https://cache.libria.fun/a/720.m3u8", hls_1080: null });
    expect(picked).toEqual({ url: "https://cache.libria.fun/a/720.m3u8", quality: "720p" });
  });

  it("hiç sağlam adres yoksa null döner", () => {
    expect(pickHlsUrl({ hls_480: null, hls_720: "http://insecure.example/a.m3u8", hls_1080: "" })).toBeNull();
  });
});
