import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * Kayıt sonrası onboarding (talimat §11): tercihler gerçekten kaydediliyor mu, kapı çalışıyor mu?
 * Test kullanıcısının durumu testten önce sıfırlanır, sonra diğer testler etkilenmesin diye
 * tamamlanmış işaretlenir.
 */
function betik(komut: string): void {
  execFileSync(
    "node",
    ["--env-file-if-exists=../../.env", "--import", "tsx", "scripts/e2e-onboarding.mts", komut],
    { cwd: process.cwd(), stdio: "inherit" },
  );
}

test.describe("onboarding", () => {
  test.beforeAll(() => {
    betik("sifirla");
  });

  test.afterAll(() => {
    betik("tamamla");
  });

  test("tür tercihleri sorulur, kaydedilir ve kalıcı olur", async ({ page }) => {
    // Tercihi olmayan kullanıcı ana sayfadan onboarding'e yönlendirilir.
    await page.goto("/");
    await expect(page).toHaveURL(/\/hosgeldin/, { timeout: 20_000 });
    await katmanlariKapat(page);

    await page.getByRole("button", { name: "Devam" }).click();
    // Onay kutusu erişilebilirlik için görsel olarak gizli; kullanıcı gibi etiketine tıkla.
    await page.getByText("Aksiyon", { exact: true }).click();
    await page.getByText("Fantastik", { exact: true }).click();
    await expect(page.getByRole("checkbox", { name: /Aksiyon/ })).toBeChecked();
    await expect(page.getByText("2/8 seçildi")).toBeVisible();

    await page.getByRole("button", { name: "Devam" }).click();
    await expect(page.getByText("Fantastik")).toBeVisible();

    await page.getByRole("button", { name: "Tamamla" }).click();
    await expect(page).not.toHaveURL(/\/hosgeldin/, { timeout: 20_000 });

    const response = await page.request.get("/api/onboarding/turler");
    expect(response.ok()).toBeTruthy();
    const data = (await response.json()) as { genres: string[]; completed: boolean };
    expect(data.completed).toBe(true);
    expect(data.genres.sort()).toEqual(["Action", "Fantasy"]);
  });
});
