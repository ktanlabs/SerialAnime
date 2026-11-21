import type { Page } from "@playwright/test";

/**
 * İlk ziyaret rehberi (`OnboardingTour`) ve duyuru penceresi (`AppPopup`) sayfanın üzerini
 * kaplayarak tıklamaları engelleyebilir. İkisi de Escape ile kapanır. Katmanlar gecikmeli
 * açılabildiği için kısa bir süre beklenir.
 */
export async function katmanlariKapat(page: Page): Promise<void> {
  for (let deneme = 0; deneme < 2; deneme += 1) {
    const katman = page.getByRole("dialog").first();
    await katman.waitFor({ state: "visible", timeout: 2_000 }).catch(() => undefined);
    if (!(await katman.isVisible().catch(() => false))) return;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
  }
}
