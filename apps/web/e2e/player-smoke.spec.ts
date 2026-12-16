import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

test.describe("oynatıcı smoke", () => {
  test("bölüm sayfası açılır ve video yüklenir", async ({ page }) => {
    const hatalar: string[] = [];
    page.on("pageerror", (hata) => hatalar.push(hata.message));

    const response = await page.goto("/anime/one-piece-21/bolum/1", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBeLessThan(400);
    await katmanlariKapat(page);
    await page.waitForFunction(() => (document.querySelector("video")?.duration ?? 0) > 1, null, {
      timeout: 45_000,
    });
    await expect(page.locator("video")).toBeVisible();
    expect(hatalar, "oynatıcı smoke yakalanmamış istemci hatası").toEqual([]);
  });
});