import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * Topluluk yazma akışı — talimat §20: butonlar gerçekten kaydetmeli.
 * Gönderi oluşturulur, sayfa yenilenip kalıcı olduğu doğrulanır, beğeni kaydedilir,
 * ardından gönderi silinerek test verisi temizlenir.
 */
test("gönderi oluşturulur, kalıcı olur ve silinir", async ({ page }) => {
  const metin = `E2E doğrulama gönderisi ${Date.now()}`;

  await page.goto("/topluluk");
  await katmanlariKapat(page);
  await page.getByPlaceholder("Neler oluyor?").fill(metin);
  await page.getByRole("button", { name: "Gönder", exact: true }).click();

  const gonderi = page.locator("article", { hasText: metin });
  await expect(gonderi).toHaveCount(1);

  // Kalıcılık: sayfa yenilenince gönderi sunucudan gelmeli.
  await page.reload({ waitUntil: "domcontentloaded" });
  await katmanlariKapat(page);
  await expect(gonderi).toHaveCount(1);

  await gonderi.getByRole("button", { name: /^Beğen/ }).click();
  await expect(gonderi.getByRole("button", { name: /^Beğen/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await gonderi.getByLabel("Gönderi seçenekleri").click();
  await gonderi.getByRole("button", { name: "Sil" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sil" }).click();

  await expect(page.locator("article", { hasText: metin })).toHaveCount(0);
});

test("gönderiye yanıt (yorum) yazılır ve kalıcı olur", async ({ page }) => {
  const metin = `E2E yorum gönderisi ${Date.now()}`;
  const yanit = `E2E yanıt ${Date.now()}`;

  await page.goto("/topluluk");
  await katmanlariKapat(page);
  await page.getByPlaceholder("Neler oluyor?").fill(metin);
  const [cevap] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/posts") && response.request().method() === "POST",
    ),
    page.getByRole("button", { name: "Gönder", exact: true }).click(),
  ]);
  const { post } = (await cevap.json()) as { post: { id: string } };
  try {
    await page.goto(`/topluluk/gonderi/${post.id}`, { waitUntil: "domcontentloaded" });
    await katmanlariKapat(page);
    await page.getByPlaceholder(/yanıt/i).fill(yanit);
    const [yanitCevabi] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/posts") && response.request().method() === "POST",
      ),
      page.getByRole("button", { name: "Yanıtla", exact: true }).click(),
    ]);
    expect(yanitCevabi.ok()).toBeTruthy();
    await expect(page.getByText(yanit, { exact: true })).toBeVisible({ timeout: 15_000 });

    await page.reload({ waitUntil: "domcontentloaded" });
    await katmanlariKapat(page);
    await expect(page.getByText(yanit, { exact: true })).toBeVisible({ timeout: 20_000 });
  } finally {
    await page.request.delete(`/api/posts/${post.id}`);
  }
});
