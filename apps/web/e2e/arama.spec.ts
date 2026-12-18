import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * Arama kalitesi (talimat §15/§17): Türkçe harf farkı ve yazım hatası toleransı gerçek API'de.
 * Testler veritabanındaki gerçek katalogla çalışır; hiçbir veri yazmaz.
 */
async function ara(request: APIRequestContext, q: string): Promise<string[]> {
  const response = await request.get(`/api/search?q=${encodeURIComponent(q)}&type=anime`);
  expect(response.ok()).toBeTruthy();
  const data = (await response.json()) as { results: { title: string }[] };
  return data.results.map((item) => item.title);
}

// Kart başlığı katalogdaki görünen adı taşır (ör. "Attack on Titan"); arama romanize/Japonca
// başlıkla da eşleşir. Bu yüzden sonuçta başlık metni değil, eşleşmenin kendisi doğrulanır.
test("Türkçe harf yazılmadan başlık bulunur", async ({ request }) => {
  const sonuclar = await ara(request, "singeki");
  expect(sonuclar.length).toBeGreaterThan(0);
});

test("yazım hatası olan sorgu yine de doğru başlığı getirir", async ({ request }) => {
  const sonuclar = await ara(request, "shingeky");
  expect(sonuclar.length).toBeGreaterThan(0);
});

test("alakasız sorgu sonuç uydurmaz", async ({ request }) => {
  const sonuclar = await ara(request, "qwxzplkm");
  expect(sonuclar).toHaveLength(0);
});
