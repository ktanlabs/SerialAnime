import { expect, test } from "@playwright/test";

/**
 * Oturum açmış kullanıcının eriştiği sayfalar gerçekten açılıyor mu?
 * Amaç görsel denetim değil: sunucu hatası, çökme veya oturumun düşmesi gibi
 * işlevsel kırılmaları yakalamak.
 */
const SAYFALAR = ["/profil", "/bildirimler", "/mesajlar", "/listelerim", "/ayarlar"] as const;

for (const yol of SAYFALAR) {
  test(`${yol} oturumlu kullanıcıya açılır`, async ({ page }) => {
    const hatalar: string[] = [];
    page.on("pageerror", (hata) => hatalar.push(hata.message));

    const response = await page.goto(yol, { waitUntil: "domcontentloaded" });
    expect(response?.status(), `${yol} HTTP durumu`).toBeLessThan(400);

    await expect(page.locator("body")).toContainText(/serialanime/i);
    expect(hatalar, `${yol} yakalanmamış istemci hatası`).toEqual([]);
  });
}

test("oturum API'de geçerli", async ({ request }) => {
  const response = await request.get("/api/quests");
  expect(response.status()).toBe(200);
});
