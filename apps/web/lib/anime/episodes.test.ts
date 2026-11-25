import { describe, expect, it } from "vitest";

import { EPISODES_PER_BLOCK, groupEpisodesBySeason } from "./episodes";

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

describe("groupEpisodesBySeason", () => {
  it("bölüm yoksa boş dizi döner", () => {
    expect(groupEpisodesBySeason([])).toEqual([]);
  });

  it("13 bölümü tek yayın bloğu tek sayfa olarak gruplar", () => {
    const groups = groupEpisodesBySeason(range(EPISODES_PER_BLOCK));
    expect(groups).toHaveLength(1);
    // Etiket sezon iddiası taşımaz: katalogda bölüm başına sezon bilgisi yok.
    expect(groups[0]!.label).toBe("Bölüm 1–13");
    expect(groups[0]!.episodes).toHaveLength(EPISODES_PER_BLOCK);
    expect(groups[0]!.pages).toEqual([{ label: "1–13", episodes: range(13) }]);
  });

  it("13'ün katı olmayan bölümler son blokta kısa kalır", () => {
    const groups = groupEpisodesBySeason(range(30));
    expect(groups.map((group) => group.label)).toEqual(["Bölüm 1–13", "Bölüm 14–26", "Bölüm 27–30"]);
    expect(groups[2]!.episodes).toEqual([27, 28, 29, 30]);
    expect(groups[2]!.pages[0]!.label).toBe("27–30");
  });

  it("tek bölümlük sayfada aralık yerine tek numara yazar", () => {
    const groups = groupEpisodesBySeason([...range(EPISODES_PER_BLOCK), 14]);
    expect(groups[1]!.episodes).toEqual([14]);
    expect(groups[1]!.pages).toEqual([{ label: "14", episodes: [14] }]);
  });

  it("uzun yapımlarda sayfa aralıkları bölünür ve bölümler tekrarsız kalır", () => {
    const groups = groupEpisodesBySeason(range(65));
    const all = groups.flatMap((group) => group.episodes);
    expect(all).toEqual(range(65));
    expect(new Set(all).size).toBe(65);
    // 13 bölümlük blok EPISODES_PER_PAGE'tan küçük olduğu için her blok tek sayfa.
    expect(groups.every((group) => group.pages.length === 1)).toBe(true);
  });
});
