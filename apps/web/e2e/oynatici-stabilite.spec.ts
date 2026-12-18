import { expect, test, type Page } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * İzleme sayfası oynatıcı sabitliği (talimat §7).
 *
 * Oynatıcı, sayfa akışındayken yuvasıyla aynı konumda durmalı; kaydırınca başlığın altına
 * sabitlenmeli; başa dönünce yeniden yuvasıyla tam hizalanmalı. Önceki uygulamada dönüşte
 * oynatıcı sabit kalıp yuvasından 6 px kayıyordu.
 */
const BOLUM_YOLU = "/anime/one-piece-21/bolum/1";

async function olcum(page: Page) {
  return page.evaluate(() => {
    const oynatici = document.querySelector<HTMLElement>("[data-global-player]");
    const yuva = document.querySelector<HTMLElement>('[aria-label="Oynatıcı"] [aria-hidden="true"]');
    if (!oynatici || !yuva) return null;
    const o = oynatici.getBoundingClientRect();
    const y = yuva.getBoundingClientRect();
    return {
      konum: getComputedStyle(oynatici).position,
      oynaticiUst: Math.round(o.top),
      oynaticiSol: Math.round(o.left),
      oynaticiGenislik: Math.round(o.width),
      yuvaUst: Math.round(y.top),
      yuvaSol: Math.round(y.left),
      yuvaGenislik: Math.round(y.width),
      kaydirma: Math.round(window.scrollY),
    };
  });
}

test.describe("oynatıcı sabitliği", () => {
  test("kaydırınca başlığın altına sabitlenir, başa dönünce yuvasına oturur", async ({ page }) => {
    await page.goto(BOLUM_YOLU, { waitUntil: "domcontentloaded" });
    await katmanlariKapat(page);
    await expect(page.locator("[data-global-player]")).toBeVisible({ timeout: 30_000 });

    // Programatik kaydırma anında olsun (smooth scroll testi yavaşlatır).
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
    });

    await expect
      .poll(async () => {
        const m = await olcum(page);
        return m ? Math.abs(m.oynaticiUst - m.yuvaUst) <= 1 : false;
      })
      .toBe(true);

    // Kaydır: oynatıcı viewport'a sabitlenir ve başlığın altında (72 px) kalır.
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(async () => (await olcum(page))?.konum).toBe("fixed");
    const sabit = await olcum(page);
    expect(sabit?.oynaticiUst).toBe(72);
    expect(sabit?.kaydirma).toBeGreaterThan(100);

    // Daha aşağıda da aynı yerde kalır.
    await page.evaluate(() => window.scrollTo(0, 700));
    await expect.poll(async () => {
      const m = await olcum(page);
      return m ? m.oynaticiUst === 72 && m.konum === "fixed" : false;
    }).toBe(true);

    // Başa dön: akışa döner, yeniden yuvasıyla aynı hizada durur.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await olcum(page))?.konum, { timeout: 5_000 }).toBe("absolute");
    await expect
      .poll(async () => {
        const m = await olcum(page);
        return m ? Math.abs(m.oynaticiUst - m.yuvaUst) <= 1 : false;
      })
      .toBe(true);
  });

  test("kaydırma video öğesini yeniden oluşturmaz", async ({ page }) => {
    await page.goto(BOLUM_YOLU, { waitUntil: "domcontentloaded" });
    await katmanlariKapat(page);
    await expect(page.locator("[data-global-player]")).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      (window as unknown as { __video?: Element | null }).__video = document.querySelector("video");
    });

    await page.evaluate(() => window.scrollTo(0, 500));
    await expect.poll(async () => (await olcum(page))?.konum).toBe("fixed");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(async () => (await olcum(page))?.konum).toBe("absolute");

    const ayniVideo = await page.evaluate(
      () =>
        Boolean(document.querySelector("video")) &&
        (window as unknown as { __video?: Element | null }).__video === document.querySelector("video"),
    );
    expect(ayniVideo, "kaydırma video öğesini yeniden mount etmemeli").toBe(true);
  });
});
