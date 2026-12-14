import { describe, expect, it } from "vitest";

import { findEpisodeUrl, parseAnimeId, parseEmbeds } from "./turkanime-source";

describe("findEpisodeUrl", () => {
  const html = [
    '<a href="https://turkanime.to/video/other-anime-1-bolum/">other</a>',
    '<a href="https://turkanime.to/video/ore-dake-level-up-na-ken-2-bolum/">2</a>',
    '<a href="https://turkanime.to/video/ore-dake-level-up-na-ken-1-bolum/">1</a>',
  ].join("\n");

  it("doğru bölümü seçer", () => {
    expect(findEpisodeUrl(html, "ore-dake-level-up-na-ken", 1)).toBe(
      "https://turkanime.to/video/ore-dake-level-up-na-ken-1-bolum/",
    );
  });

  it("başka animenin bölümünü kabul etmez", () => {
    expect(findEpisodeUrl(html, "baska-anime", 1)).toBeNull();
  });

  it("filmde tek bağlantıyı 1. bölüm sayar", () => {
    const movie = '<a href="https://turkanime.to/video/howl-no-ugoku-shiro/">izle</a>';
    expect(findEpisodeUrl(movie, "howl-no-ugoku-shiro", 1)).toBe("https://turkanime.to/video/howl-no-ugoku-shiro/");
    expect(findEpisodeUrl(movie, "howl-no-ugoku-shiro", 2)).toBeNull();
  });
});

describe("parseEmbeds", () => {
  it("imzalı embed adreslerini tekilleştirir", () => {
    const html =
      '<a data-kaynak-id="1" data-src="/embed/760075?expires=1797284106&amp;signature=abc123"></a>' +
      '<a data-src="/embed/760075?expires=1797284106&amp;signature=abc123"></a>';
    expect(parseEmbeds(html)).toEqual([
      "https://turkanime.to/embed/760075?expires=1797284106&signature=abc123",
    ]);
  });

  it("embed yoksa boş liste döner", () => {
    expect(parseEmbeds("<html></html>")).toEqual([]);
  });
});

describe("parseAnimeId", () => {
  it("sayfadaki kimliği okur", () => {
    expect(parseAnimeId('<a data-ajax="ajax/bolumler&amp;animeId=8830"></a>')).toBe("8830");
    expect(parseAnimeId('<div data-anime="8501"></div>')).toBe("8501");
    expect(parseAnimeId("<html></html>")).toBeNull();
  });
});
