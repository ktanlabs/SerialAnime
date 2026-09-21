import { describe, expect, it } from "vitest";
import { isLibraryStatus, normalizeLibraryProgress } from "./library";

describe("normalizeLibraryProgress", () => {
  it("izlenen bölümü 0 ile toplam arasına sıkıştırır", () => {
    expect(normalizeLibraryProgress({ status: "watching", episodesWatched: 99, totalEpisodes: 12 })).toEqual({
      status: "completed",
      episodesWatched: 12,
    });
    expect(normalizeLibraryProgress({ status: "watching", episodesWatched: -4, totalEpisodes: 12 })).toEqual({
      status: "watching",
      episodesWatched: 0,
    });
  });

  it('"Bitirdim" toplam biliniyorsa tüm bölümleri izlenmiş sayar', () => {
    expect(normalizeLibraryProgress({ status: "completed", episodesWatched: 3, totalEpisodes: 24 })).toEqual({
      status: "completed",
      episodesWatched: 24,
    });
  });

  it('"Bitirdim" toplam bilinmiyorsa girilen ilerlemeyi korur', () => {
    expect(normalizeLibraryProgress({ status: "completed", episodesWatched: 40, totalEpisodes: null })).toEqual({
      status: "completed",
      episodesWatched: 40,
    });
  });

  it('"Planlıyorum" ilerlemeyi sıfırlar', () => {
    expect(normalizeLibraryProgress({ status: "planned", episodesWatched: 5, totalEpisodes: 12 })).toEqual({
      status: "planned",
      episodesWatched: 0,
    });
  });

  it("durumsuz ilerlemeyi İzliyorum yapar, ilerleme yoksa durumsuz bırakır", () => {
    expect(normalizeLibraryProgress({ status: null, episodesWatched: 2, totalEpisodes: 12 }).status).toBe("watching");
    expect(normalizeLibraryProgress({ status: null, episodesWatched: 0, totalEpisodes: 12 }).status).toBeNull();
  });

  it("Ara verdim / Bıraktım durumlarını son bölümde bile değiştirmez", () => {
    expect(normalizeLibraryProgress({ status: "dropped", episodesWatched: 12, totalEpisodes: 12 }).status).toBe("dropped");
    expect(normalizeLibraryProgress({ status: "on_hold", episodesWatched: 12, totalEpisodes: 12 }).status).toBe("on_hold");
  });

  it("kesirli girdiyi tam sayıya çevirir", () => {
    expect(normalizeLibraryProgress({ status: "watching", episodesWatched: 3.9, totalEpisodes: null }).episodesWatched).toBe(3);
  });
});

describe("isLibraryStatus", () => {
  it("yalnızca bilinen durumları kabul eder", () => {
    expect(isLibraryStatus("watching")).toBe(true);
    expect(isLibraryStatus("dropped")).toBe(true);
    expect(isLibraryStatus("finished")).toBe(false);
    expect(isLibraryStatus(null)).toBe(false);
  });
});
