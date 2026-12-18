import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

const BOLUM_YOLU = "/anime/one-piece-21/bolum/1";

test.describe("oda akışı", () => {
  test("odalar sayfası açılır", async ({ page }) => {
    const hatalar: string[] = [];
    page.on("pageerror", (hata) => hatalar.push(hata.message));

    const response = await page.goto("/odalar", { waitUntil: "domcontentloaded" });
    expect(response?.status(), "/odalar HTTP durumu").toBeLessThan(400);
    await expect(page.locator("body")).toContainText(/serialanime/i);
    expect(hatalar, "/odalar yakalanmamış istemci hatası").toEqual([]);
  });

  test("oda kurulur, mesaj gönderilir ve ayrılır", async ({ page }) => {
    const hatalar: string[] = [];
    page.on("pageerror", (hata) => hatalar.push(hata.message));

    await page.goto(BOLUM_YOLU);
    await katmanlariKapat(page);
    await page.waitForFunction(() => (document.querySelector("video")?.duration ?? 0) > 1, null, {
      timeout: 45_000,
    });

    await page.locator("div[aria-label$='bölüm oynatıcısı']").first().focus();
    await page.getByRole("button", { name: "Oda ile izle" }).click();
    await expect(page.getByRole("dialog", { name: "İzleme odası" })).toBeVisible();

    await page.getByRole("button", { name: "Odayı oluştur" }).click();

    await expect(page.getByText("Oda kodu")).toBeVisible({ timeout: 15_000 });
    const kodMetni = await page.locator("p.font-mono").first().textContent();
    expect(kodMetni?.trim().length ?? 0).toBeGreaterThan(3);

    // Oda paneli kapanır; sohbet oynatıcının içindeki ayrı panelden açılır.
    const panel = page.getByRole("dialog", { name: "İzleme odası" });
    await panel.getByRole("button", { name: "Paneli kapat" }).click();
    await page.getByRole("button", { name: "Sohbeti göster" }).click();

    const mesaj = "smoke test mesajı";
    await page.locator("#room-chat-input").fill(mesaj);
    await page
      .locator("form:has(#room-chat-input)")
      .getByRole("button", { name: "Gönder" })
      .click();
    // Mesaj hem sohbet panelinde hem oynatıcı balonunda görünür.
    await expect(page.getByText(mesaj).first()).toBeVisible({ timeout: 10_000 });

    // Ayrılmak için oda panelini yeniden aç.
    await page.getByRole("button", { name: "Oda ile izle" }).click();
    await expect(panel).toBeVisible();
    await page.getByRole("button", { name: "Odadan ayrıl" }).click();
    await expect(page.getByText("Oda kodu")).toBeHidden({ timeout: 10_000 });

    expect(hatalar, "oda akışında yakalanmamış istemci hatası").toEqual([]);
  });
});