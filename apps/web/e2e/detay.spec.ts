import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * Mobil eylem çubuğu — gerileme testi.
 *
 * Çubuk `position: fixed` ile viewport tabanına oturmalı. Üst öğede kalan bir
 * `transform` (sayfa geçiş animasyonu) fixed çocuklar için kapsayıcı blok yaratıp
 * çubuğu sayfanın en altına yapıştırıyordu. Ayrıca sayfa başında, künyedeki izle
 * düğmesiyle çakışmaması için gizli kalmalı.
 */
test("mobil eylem çubuğu viewport tabanına sabitlenir", async ({ page, isMobile }) => {
  test.skip(!isMobile, "çubuk yalnızca mobilde görünür");

  await page.goto("/anime/one-piece-21");
  await katmanlariKapat(page);

  const cubuk = page.getByTestId("anime-sticky-actions");
  await expect(cubuk).toBeHidden();

  await page.evaluate(() => window.scrollTo({ top: 1200, behavior: "instant" }));
  await expect(cubuk).toBeVisible();

  const kutu = await cubuk.boundingBox();
  const gorunum = page.viewportSize();
  expect(kutu).not.toBeNull();
  expect(gorunum).not.toBeNull();
  // Alt gezinme çubuğunun üstünde bitmeli: viewport tabanından en az 40 px yukarıda.
  expect(gorunum!.height - (kutu!.y + kutu!.height)).toBeGreaterThan(40);
});
