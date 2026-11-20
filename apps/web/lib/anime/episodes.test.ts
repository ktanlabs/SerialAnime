import { describe, expect, it } from "vitest";

import { EPISODES_PER_SEASON, groupEpisodesBySeason } from "./episodes";

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

describe("groupEpisodesBySeason", () => {
  it("bölüm yoksa boş dizi döner", () => {
    expect(groupEpisodesBySeason([])).toEqual([]);
  });

  it("13 bölümü tek sezon tek sayfa olarak gruplar", () => {
    const groups = groupEpisodesBySeason(range(EPISODES_PER_SEASON));
    expect(groups).toHaveLength(1);
    expect(groups[0]!.label).toBe("1. sezon");
    expect(groups[0]!.episodes).toHaveLength(EPISODES_PER_SEASON);
    expect(groups[0]!.pages).toEqual([{ label: "1–13", episodes: range(13) }]);
  });

  it("13'ün katı olmayan bölümler son sezonda kısa kalır", () => {
    const groups = groupEpisodesBySeason(range(30));
    expect(groups.map((group) => group.label)).toEqual(["1. sezon", "2. sezon", "3. sezon"]);
    expect(groups[2]!.episodes).toEqual([27, 28, 29, 30]);
    expect(groups[2]!.pages[0]!.label).toBe("27–30");
  });

  it("tek bölümlük sayfada aralık yerine tek numara yazar", () => {
    const groups = groupEpisodesBySeason([...range(EPISODES_PER_SEASON), 14]);
    expect(groups[1]!.episodes).toEqual([14]);
    expect(groups[1]!.pages).toEqual([{ label: "14", episodes: [14] }]);
  });

  it("uzun sezonlarda sayfa aralıkları bölünür ve bölümler tekrarsız kalır", () => {
    const groups = groupEpisodesBySeason(range(65));
    const all = groups.flatMap((group) => group.episodes);
    expect(all).toEqual(range(65));
    expect(new Set(all).size).toBe(65);
    // 13 bölümlük sezon EPISODES_PER_PAGE'tan küçük olduğu için her sezon tek sayfa.
    expect(groups.every((group) => group.pages.length === 1)).toBe(true);
  });
});
