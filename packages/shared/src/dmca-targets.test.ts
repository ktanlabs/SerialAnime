import { describe, expect, it } from "vitest";
import { extractDmcaTargets, hasDmcaTargets } from "./dmca-targets";

const HOST = "serialanime.us.ci";

describe("extractDmcaTargets", () => {
  it("bölüm ve anime sayfası adreslerini ayıklar", () => {
    const targets = extractDmcaTargets(
      "https://serialanime.us.ci/anime/naruto-shippuden-1735/bolum/12, https://serialanime.us.ci/anime/attack-on-titan-16498",
      HOST,
    );
    expect(targets.episodes).toEqual([{ anilistId: 1735, episode: 12 }]);
    expect(targets.animes).toEqual([16498]);
  });

  it("göreli yolları da kabul eder, tekrarları tekilleştirir", () => {
    const targets = extractDmcaTargets("/anime/x-5/bolum/1\n/anime/x-5/bolum/1\n/anime/x-5/bolum/2", HOST);
    expect(targets.episodes).toEqual([
      { anilistId: 5, episode: 1 },
      { anilistId: 5, episode: 2 },
    ]);
  });

  it("başka sitenin /anime/ adresini hedef saymaz ama video adresi olarak tutar", () => {
    const targets = extractDmcaTargets("https://hak-sahibi.com/anime/x-5/bolum/1", HOST);
    expect(targets.episodes).toEqual([]);
    expect(targets.animes).toEqual([]);
    expect(targets.urls).toEqual(["https://hak-sahibi.com/anime/x-5/bolum/1"]);
  });

  it("video adresini sondaki noktalamadan arındırır", () => {
    const targets = extractDmcaTargets("Video: (https://cdn.ornek.com/b1.mp4).", HOST);
    expect(targets.urls).toEqual(["https://cdn.ornek.com/b1.mp4"]);
  });

  it("eşleşme yoksa boş döner", () => {
    const targets = extractDmcaTargets("Bu içerik izinsiz kullanılıyor, lütfen kaldırın.", HOST);
    expect(hasDmcaTargets(targets)).toBe(false);
  });
});
