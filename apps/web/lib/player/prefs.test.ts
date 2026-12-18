import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Oynatıcı tercihleri deposu. `window` ve `fetch` sahte; modül her testte yeniden yüklenir ki
 * modül içindeki önbellek ve hesap senkronu bayrağı testler arasında taşınmasın.
 */

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  };
}

let storage: Storage;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetModules();
  storage = memoryStorage();
  vi.stubGlobal("window", { localStorage: storage });
  fetchMock = vi.fn(() => Promise.resolve(new Response("{}", { status: 200 })));
  vi.stubGlobal("fetch", fetchMock);
});

async function loadPrefs() {
  return await import("./prefs");
}

describe("readPrefs", () => {
  it("kayıt yokken varsayılanları döner", async () => {
    const { readPrefs, DEFAULT_PREFS } = await loadPrefs();
    expect(readPrefs()).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS.autoplayNextEpisode).toBe(true);
  });

  it("geçersiz hız ve sarma adımı değerlerini varsayılana indirir", async () => {
    storage.setItem(
      "serialanime.player.prefs",
      JSON.stringify({ rate: 3, seekStep: 7, autoSkipIntro: "yes" }),
    );
    const { readPrefs, DEFAULT_PREFS } = await loadPrefs();
    expect(readPrefs()).toEqual(DEFAULT_PREFS);
  });

  it("geçerli değerleri korur ve sonraki bölüm tercihini yalnızca açıkça kapatılınca kapatır", async () => {
    storage.setItem(
      "serialanime.player.prefs",
      // Eski kayıtlardaki kaldırılmış alanlar okumayı bozmamalı.
      JSON.stringify({ rate: 1.25, seekStep: 15, upscale: "cinema" }),
    );
    const { readPrefs } = await loadPrefs();
    expect(readPrefs()).toMatchObject({ rate: 1.25, seekStep: 15, autoplayNextEpisode: true });

    storage.setItem("serialanime.player.prefs", JSON.stringify({ autoplayNextEpisode: false }));
    const fresh = await loadPrefs();
    expect(fresh.readPrefs().autoplayNextEpisode).toBe(false);
  });

  it("bozuk JSON'da varsayılana döner", async () => {
    storage.setItem("serialanime.player.prefs", "{bozuk");
    const { readPrefs, DEFAULT_PREFS } = await loadPrefs();
    expect(readPrefs()).toEqual(DEFAULT_PREFS);
  });
});

describe("writePrefs ve hesap senkronu", () => {
  it("cihazda kalan tercihler sunucuya istek atmaz", async () => {
    const { writePrefs, prefsSnapshot } = await loadPrefs();
    writePrefs({ rate: 1.5, seekStep: 10 });
    expect(prefsSnapshot()).toMatchObject({ rate: 1.5, seekStep: 10 });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(JSON.parse(storage.getItem("serialanime.player.prefs") ?? "{}")).toMatchObject({ rate: 1.5, seekStep: 10 });
  });

  it("hesap değerleri geldikten sonra yalnızca hesap alanlarını gönderir", async () => {
    const { writePrefs, applyAccountPrefs } = await loadPrefs();
    applyAccountPrefs({ autoSkipIntro: true, autoplayNextEpisode: false });

    writePrefs({ autoSkipIntro: false, rate: 1.5 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/settings/player");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ autoSkipIntro: false });
  });

  it("sunucudan gelen değer cihaz tercihlerini ezmez", async () => {
    storage.setItem("serialanime.player.prefs", JSON.stringify({ rate: 2, autoSkipIntro: false }));
    const { applyAccountPrefs, prefsSnapshot } = await loadPrefs();
    applyAccountPrefs({ autoSkipIntro: true, autoplayNextEpisode: true });
    expect(prefsSnapshot()).toMatchObject({ rate: 2, autoSkipIntro: true, autoplayNextEpisode: true });
  });

  it("disableAccountPrefsSync sonrası istek kesilir (çıkış)", async () => {
    const { writePrefs, applyAccountPrefs, disableAccountPrefsSync } = await loadPrefs();
    applyAccountPrefs({ autoSkipIntro: true, autoplayNextEpisode: true });
    disableAccountPrefsSync();
    writePrefs({ autoSkipIntro: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
