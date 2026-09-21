import { describe, expect, it } from "vitest";
import {
  ageLabel,
  buildAnimeSlug,
  currentSeason,
  fuzzyDateToIso,
  mapAniListMedia,
  nextSeason,
  parseAnimeSlugId,
  parseMalRating,
  type AniListMedia,
} from "./catalog";

const MEDIA: AniListMedia = {
  id: 16498,
  idMal: 16498,
  title: { romaji: "Shingeki no Kyojin", english: "Attack on Titan", native: "進撃の巨人" },
  format: "TV",
  status: "FINISHED",
  episodes: 25,
  duration: 24,
  season: "SPRING",
  seasonYear: 2013,
  startDate: { year: 2013, month: 4, day: 7 },
  endDate: { year: 2013, month: 9, day: null },
  genres: ["Action", "Drama"],
  averageScore: 84,
  popularity: 500000,
  trending: 120,
  isAdult: false,
  description: "Hikaye<br>devam eder &amp; sürer.",
  coverImage: { extraLarge: "https://s4.anilist.co/file/cover.jpg", large: null, color: "#e4a15d" },
  bannerImage: "http://s4.anilist.co/file/banner.jpg",
  trailer: { id: "abc123XYZ_-", site: "youtube" },
  studios: {
    edges: [
      { isMain: false, node: { id: 2, name: "Yardımcı Stüdyo", isAnimationStudio: true } },
      { isMain: true, node: { id: 1, name: "Wit Studio", isAnimationStudio: true } },
      { isMain: false, node: { id: 3, name: "Yayıncı", isAnimationStudio: false } },
    ],
  },
  nextAiringEpisode: { airingAt: 1_800_000_000, episode: 26 },
};

describe("mapAniListMedia", () => {
  const mapped = mapAniListMedia(MEDIA);

  it("başlık, slug ve kimlikleri üretir", () => {
    expect(mapped.displayTitle).toBe("Attack on Titan");
    expect(mapped.slug).toBe("attack-on-titan-16498");
    expect(mapped.anilistId).toBe(16498);
    expect(mapped.malId).toBe(16498);
  });

  it("açıklamayı düz metne çevirir", () => {
    expect(mapped.synopsis).toBe("Hikaye\ndevam eder & sürer.");
  });

  it("stüdyoları filtreler ve ana stüdyoyu öne alır", () => {
    expect(mapped.studios.map((s) => s.name)).toEqual(["Wit Studio", "Yardımcı Stüdyo"]);
  });

  it("güvensiz görsel adreslerini eler, güvenli olanı korur", () => {
    expect(mapped.coverUrl).toBe("https://s4.anilist.co/file/cover.jpg");
    expect(mapped.bannerUrl).toBeNull();
  });

  it("eksik tarihi null bırakır, tam tarihi ISO yapar", () => {
    expect(mapped.startDate).toBe("2013-04-07");
    expect(mapped.endDate).toBeNull();
    expect(fuzzyDateToIso({ year: 2020, month: 1, day: 5 })).toBe("2020-01-05");
  });

  it("sıradaki bölüm zamanını tarihe çevirir", () => {
    expect(mapped.nextEpisode).toBe(26);
    expect(mapped.nextAiringAt?.getTime()).toBe(1_800_000_000_000);
  });

  it("başlıksız kayıtta yedek başlık kullanır", () => {
    const bare = mapAniListMedia({ ...MEDIA, title: { romaji: null, english: null, native: null } });
    expect(bare.displayTitle).toBe("Anime 16498");
  });
});

describe("slug", () => {
  it("adresin sonundaki kimliği okur", () => {
    expect(parseAnimeSlugId("attack-on-titan-16498")).toBe(16498);
    expect(parseAnimeSlugId("anime-1")).toBe(1);
  });

  it("kimliksiz veya geçersiz adresi reddeder", () => {
    expect(parseAnimeSlugId("attack-on-titan")).toBeNull();
    expect(parseAnimeSlugId("attack-on-titan-0")).toBeNull();
    expect(parseAnimeSlugId("1234567890123-x")).toBeNull();
  });

  it("üretilen slug geri çözülebilir", () => {
    expect(parseAnimeSlugId(buildAnimeSlug("Şeker Kız", 77))).toBe(77);
  });
});

describe("parseMalRating / ageLabel", () => {
  it("Jikan derecelerini ayrıştırır", () => {
    expect(parseMalRating("G - All Ages")?.code).toBe("G");
    expect(parseMalRating("PG - Children")?.code).toBe("PG");
    expect(parseMalRating("PG-13 - Teens 13 or older")?.code).toBe("PG-13");
    expect(parseMalRating("R - 17+ (violence & profanity)")?.code).toBe("R");
    expect(parseMalRating("R+ - Mild Nudity")?.code).toBe("R+");
    expect(parseMalRating("Rx - Hentai")?.code).toBe("Rx");
  });

  it("R+ ve Rx'i yetişkin sayar, diğerlerini saymaz", () => {
    expect(parseMalRating("R+ - Mild Nudity")?.adult).toBe(true);
    expect(parseMalRating("Rx - Hentai")?.adult).toBe(true);
    expect(parseMalRating("R - 17+ (violence & profanity)")?.adult).toBe(false);
    expect(parseMalRating("PG-13 - Teens 13 or older")?.adult).toBe(false);
  });

  it("tanınmayan değerde null döner", () => {
    expect(parseMalRating("None")).toBeNull();
    expect(parseMalRating(null)).toBeNull();
    expect(parseMalRating("")).toBeNull();
  });

  it("yaş etiketi derece yoksa isAdult'a düşer", () => {
    expect(ageLabel({ isAdult: false, malRatingCode: "PG-13" })).toBe("13+");
    expect(ageLabel({ isAdult: true })).toBe("18+");
    expect(ageLabel({ isAdult: false })).toBeNull();
  });
});

describe("sezonlar", () => {
  it("ayı sezona çevirir", () => {
    expect(currentSeason(new Date("2026-01-15T00:00:00Z"))).toEqual({ season: "WINTER", year: 2026 });
    expect(currentSeason(new Date("2026-04-01T00:00:00Z"))).toEqual({ season: "SPRING", year: 2026 });
    expect(currentSeason(new Date("2026-09-20T00:00:00Z"))).toEqual({ season: "SUMMER", year: 2026 });
    expect(currentSeason(new Date("2026-10-01T00:00:00Z"))).toEqual({ season: "FALL", year: 2026 });
  });

  it("yıl sonunda sonraki sezon yeni yıla geçer", () => {
    expect(nextSeason(new Date("2026-11-01T00:00:00Z"))).toEqual({ season: "WINTER", year: 2027 });
    expect(nextSeason(new Date("2026-02-01T00:00:00Z"))).toEqual({ season: "SPRING", year: 2026 });
  });
});
