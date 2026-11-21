import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

const EMAIL = process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test";
const PASSWORD = process.env.E2E_USER_PASSWORD ?? "E2E-Test-Sifre-2026";

// Bu dosya misafir kullanıcıyı doğrular: kurulum projesinin bıraktığı çerezleri kullanma.
test.use({ storageState: { cookies: [], origins: [] } });

test("oturum yokken profil sayfası giriş çağrısı gösterir", async ({ page }) => {
  await page.goto("/profil");

  // Profil herkese açık ama misafire kişisel veri göstermez; giriş/kayıt çağrısı çıkar.
  await expect(page.getByText("SerialAnime'ye katıl")).toBeVisible();
  await expect(page.getByRole("link", { name: /giriş yap/i }).first()).toBeVisible();
});

test("hatalı şifre girişi hata mesajıyla reddedilir", async ({ page }) => {
  await page.goto("/giris");
  // Misafirde duyuru penceresi her yeni tarayıcı bağlamında yeniden açılır.
  await katmanlariKapat(page);
  await page.getByLabel("E-posta veya kullanıcı adı").fill(EMAIL);
  await page.locator('input[name="password"]').fill("yanlis-sifre-2026");
  await page.getByRole("button", { name: "Giriş yap", exact: true }).click();

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/giris/);
});

test("doğru bilgilerle giriş profili açar", async ({ page }) => {
  await page.goto("/giris");
  await katmanlariKapat(page);
  await page.getByLabel("E-posta veya kullanıcı adı").fill(EMAIL);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Giriş yap", exact: true }).click();

  await expect(page).toHaveURL(/\/profil/, { timeout: 20_000 });
  // İlk istek, sayfa henüz derlenirken oturum sorgusunun 3 sn üst sınırına takılıp anonim
  // render edebiliyor (uygulamanın tasarlanmış davranışı). Sıcak sunucuda tekrar isteyelim.
  await page.reload({ waitUntil: "domcontentloaded" });
  // Mobilde kullanıcı adı gizlenebilir; giriş yapmış profilin kısayollar bölümü her boyutta görünür.
  await expect(page.getByRole("heading", { name: "Kısayollar" })).toBeVisible({ timeout: 20_000 });
});

test("giriş sayfası 320 px ekranda yatay taşmıyor", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/giris");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
