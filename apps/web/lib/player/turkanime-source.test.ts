import { describe, expect, it } from "vitest";

import { extractPackedHls, findEpisodeUrl, parseAnimeId, parseEmbeds, unpackPacker } from "./turkanime-source";

/** Dean Edwards paketleyicisinin sözlüğü geri koyduğu yol. */
describe("unpackPacker", () => {
  it("sözlük sözcüklerini yerine koyar", () => {
    expect(unpackPacker("0 1 2", 10, 3, "a|b|c")).toBe("a b c");
  });
});

describe("extractPackedHls", () => {
  it("paketlenmiş betikten m3u8 adresini çıkarır", () => {
    const packed =
      "eval(function(p,a,c,k,e,d){while(c--)if(k[c])p=p.replace(new RegExp('\\\\b'+c.toString(a)+'\\\\b','g'),k[c]);return p}(" +
      "'https://0.test/1/2.3?t=4',10,5,'cdn|hls|master|m3u8|tok'.split('|'))";
    expect(extractPackedHls(packed)).toBe("https://cdn.test/hls/master.m3u8?t=tok");
  });

  it("paket yoksa null döner", () => {
    expect(extractPackedHls("<html></html>")).toBeNull();
  });
});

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
