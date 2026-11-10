import { describe, expect, it } from "vitest";
import { classifyArchiveAdult, confidenceRank, mapArchiveGenres, mapArchiveRow, planArchiveImport, type ArchiveRow } from "./archive-catalog";

const BASE: ArchiveRow = {
  id: 1,
  title: "Punch Line",
  anilistId: 21461,
  malId: 27899,
  englishTitle: null,
  nativeTitle: null,
  format: "TV",
  episodes: 12,
  durationMin: 24,
  status: "FINISHED",
  season: "SPRING",
  year: 2015,
  score: 7.04,
  tags: ["comedy", "ecchi", "asia", "cgi"],
  confidence: "offline-exact",
};

describe("mapArchiveRow", () => {
  it("künyeyi sitenin biçimine çevirir", () => {
    const result = mapArchiveRow(BASE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      anilistId: 21461,
      malId: 27899,
      slug: "punch-line-21461",
      displayTitle: "Punch Line",
      status: "FINISHED",
      averageScore: 70,
      genres: ["Comedy", "Ecchi"],
      isAdult: false,
      popularity: 0,
      trending: 0,
    });
  });

  it("AniList kimliği olmayan satırı almaz", () => {
    expect(mapArchiveRow({ ...BASE, anilistId: null })).toEqual({ ok: false, reason: "no_anilist_id" });
  });

  it("düşük güvenli eşleşmeyi almaz", () => {
    expect(mapArchiveRow({ ...BASE, confidence: "offline-partial" })).toEqual({ ok: false, reason: "low_confidence" });
    expect(mapArchiveRow({ ...BASE, confidence: null })).toEqual({ ok: false, reason: "low_confidence" });
  });

  it("açık içeriği varsayılan olarak almaz, istenirse 18+ işaretleyerek alır", () => {
    const explicit = { ...BASE, tags: ["hentai"] };
    expect(mapArchiveRow(explicit)).toEqual({ ok: false, reason: "explicit_adult" });
    const allowed = mapArchiveRow(explicit, { includeExplicit: true });
    expect(allowed.ok && allowed.value.isAdult).toBe(true);
  });

  it("sınırda etiketleri 18+ işaretler", () => {
    const result = mapArchiveRow({ ...BASE, tags: ["borderline porn"] });
    expect(result.ok && result.value.isAdult).toBe(true);
  });

  it("ecchi tek başına 18+ yapmaz", () => {
    expect(classifyArchiveAdult(["ecchi"])).toEqual({ explicit: false, flagged: false });
  });

  it("durum, sezon ve biçimi AniList sabitlerine eşler; bilinmeyeni null yapar", () => {
    const result = mapArchiveRow({ ...BASE, status: "ONGOING", season: "UNDEFINED", format: "WEIRD" });
    expect(result.ok && [result.value.status, result.value.season, result.value.format]).toEqual(["RELEASING", null, null]);
    const upcoming = mapArchiveRow({ ...BASE, status: "UPCOMING" });
    expect(upcoming.ok && upcoming.value.status).toBe("NOT_YET_RELEASED");
    const unknown = mapArchiveRow({ ...BASE, status: "UNKNOWN" });
    expect(unknown.ok && unknown.value.status).toBeNull();
  });

  it("geçersiz puan ve sayıları null yapar", () => {
    const result = mapArchiveRow({ ...BASE, score: 0, episodes: 0, durationMin: -3, year: null });
    expect(result.ok && [result.value.averageScore, result.value.episodes, result.value.durationMin, result.value.seasonYear]).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("mapArchiveGenres", () => {
  it("yalnızca bilinen türleri alır, tekilleştirir ve sıralar", () => {
    expect(mapArchiveGenres(["Robots", "mecha", "asia", "magical girl", "mahou shoujo", "science fiction"])).toEqual([
      "Mahou Shoujo",
      "Mecha",
      "Sci-Fi",
    ]);
  });
});

describe("confidenceRank", () => {
  it("sıralar ve partial'ı dışarıda bırakır", () => {
    expect(confidenceRank("offline-manual-fix")).toBeLessThan(confidenceRank("offline-exact") as number);
    expect(confidenceRank("offline-exact")).toBeLessThan(confidenceRank("offline-exact-syn") as number);
    expect(confidenceRank("offline-partial")).toBeNull();
  });
});

describe("planArchiveImport", () => {
  it("aynı AniList kimliğinde en güvenilir satırı tutar ve sonucu kimliğe göre sıralar", () => {
    const rows: ArchiveRow[] = [
      { ...BASE, id: 5, anilistId: 900, title: "Zayıf", confidence: "offline-exact-syn" },
      { ...BASE, id: 6, anilistId: 900, title: "Güçlü", confidence: "offline-exact" },
      { ...BASE, id: 7, anilistId: 100, title: "Başa" },
      { ...BASE, id: 8, anilistId: null },
      { ...BASE, id: 9, anilistId: 300, confidence: "offline-partial" },
      { ...BASE, id: 10, anilistId: 400, tags: ["erotica"] },
    ];
    const plan = planArchiveImport(rows);
    expect(plan.rows.map((row) => [row.anilistId, row.displayTitle])).toEqual([
      [100, "Başa"],
      [900, "Güçlü"],
    ]);
    expect(plan.skipped).toEqual({ no_anilist_id: 1, low_confidence: 1, explicit_adult: 1, duplicate: 1, no_title: 0 });
  });
});
