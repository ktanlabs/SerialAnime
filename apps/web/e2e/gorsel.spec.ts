import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * Görsel regresyon: temel sayfalar masaüstü ve mobil projelerde aynı görünümde mi?
 *
 * Karşılaştırma ilk piksel farkında değil, küçük oranda (%1) farkı tolere eder; kar animasyonu
 * canvas'ı maskelenir. Yeni ekran görüntüsü tabanı: `pnpm exec playwright test e2e/gorsel.spec.ts --update-snapshots`.
 */
const SAYFALAR = [
  { ad: "giris", yol: "/giris" },
  { ad: "arama", yol: "/ara?q=one" },
  { ad: "anime-detay", yol: "/anime/one-piece-21" },
] as const;

test.use({ reducedMotion: "reduce" });

for (const sayfa of SAYFALAR) {
  test(`${sayfa.ad} görünümü değişmedi`, async ({ page }) => {
    await page.goto(sayfa.yol, { waitUntil: "load" });
    await katmanlariKapat(page);
    await page.waitForTimeout(1_200);
    await expect(page).toHaveScreenshot(`${sayfa.ad}.png`, {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
      mask: [page.locator("canvas")],
    });
  });
}
