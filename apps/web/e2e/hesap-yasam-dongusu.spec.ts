import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  guvenlikAyarlari,
  hesapAc,
  hesapBetik,
  hesapDurumu,
  HESAP,
} from "./hesap-yardimci";
import { katmanlariKapat } from "./yardimci";

/**
 * Hesap yaşam döngüsü: kayıt, profil düzenleme, mesajlaşma, dondurma, silme ve ban akışları.
 * Ana test kullanıcısına dokunmaz; `scripts/e2e-hesap.mts` ile ayrı bir hesabı her testten
 * önce yeniden kurar.
 */
test.describe("hesap yaşam döngüsü", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("yeni kullanıcı kayıt olur, e-postasını doğrular ve giriş yapar", async ({
    page,
  }) => {
    const damga = Date.now().toString().slice(-9);
    const eposta = `e2e-kayit-${damga}@serialanime.test`;
    const kullaniciAdi = `e2e_k${damga}`;
    const sifre = "Guclu-Sifre-2026!x";

    try {
      await page.goto("/kayit", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await page.getByLabel("E-posta").fill(eposta);
      await page.getByLabel("Şifre", { exact: true }).fill(sifre);
      await page.getByRole("button", { name: "Devam", exact: true }).click();
      await page.getByLabel("Kullanıcı adı").fill(kullaniciAdi);
      await page.getByRole("button", { name: "Devam", exact: true }).click();
      await page.getByLabel("Doğum tarihi").fill("1990-05-15");
      await page.getByRole("button", { name: "Hesap oluştur", exact: true }).click();

      await expect(page.getByRole("heading", { name: "E-postanı doğrula" })).toBeVisible({
        timeout: 20_000,
      });

      hesapBetik("kayit-dogrula", eposta);

      await page.goto("/giris", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await page.getByLabel("E-posta veya kullanıcı adı").fill(eposta);
      await page.locator('input[name="password"]').fill(sifre);
      await page.getByRole("button", { name: "Giriş yap", exact: true }).click();
      await expect(page).toHaveURL(/\/profil/, { timeout: 20_000 });
      await page.reload({ waitUntil: "domcontentloaded" });
      // Yeni hesap ilk girişte tür tercihi kurulumuyla karşılanır; oturum açıldığını bu ekran doğrular.
      await expect(page.getByRole("heading", { name: /Hoş geldin/ })).toBeVisible({
        timeout: 20_000,
      });
    } finally {
      hesapBetik("kayit-sil", eposta);
    }
  });

  test("kullanıcı profil durumunu düzenler ve kayıt kalıcı olur", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/ayarlar?bolum=profil", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      const alan = page.locator("#profile-status");
      await expect(alan).toBeVisible({ timeout: 30_000 });
      const metin = `E2E durum ${Date.now()}`;
      await alan.fill(metin);
      await page.getByRole("button", { name: "Kaydet", exact: true }).click();
      await expect(page.getByText("Durum güncellendi.")).toBeVisible({ timeout: 15_000 });

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.locator("#profile-status")).toHaveValue(metin, { timeout: 20_000 });
      expect(hesapDurumu().user?.bio).toBe(metin);
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("kullanıcı başka bir kullanıcıya mesaj gönderir ve mesaj kalıcı olur", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/mesajlar/yeni?kullanici=e2e_sohbet", { waitUntil: "domcontentloaded" });
      await page.waitForURL(/\/mesajlar\/[0-9a-f-]{36}/, { timeout: 30_000 });
      await katmanlariKapat(page);

      const metin = `E2E mesaj ${Date.now()}`;
      // Sohbet başlığı yalnızca konuşma ayrıntısı yüklendikten sonra görünür; gönderim bunu bekler.
      await expect(page.getByRole("link", { name: /@e2e_sohbet/ })).toBeVisible({
        timeout: 30_000,
      });
      const kutu = page.locator("#dm-draft");
      await kutu.fill(metin);
      const [gonderim] = await Promise.all([
        page.waitForResponse(
          (response) =>
            /\/api\/conversations\/[0-9a-f-]+\/messages$/.test(new URL(response.url()).pathname) &&
            response.request().method() === "POST",
        ),
        page.getByRole("button", { name: "Gönder", exact: true }).click(),
      ]);
      expect(gonderim.status()).toBe(201);
      await expect(page.getByText(metin, { exact: true })).toBeVisible({ timeout: 20_000 });

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByText(metin, { exact: true })).toBeVisible({ timeout: 30_000 });
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("kullanıcı hesabını dondurur ve yeniden etkinleştirir", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await guvenlikAyarlari(page);
      await page.getByRole("button", { name: "Hesabımı dondur", exact: true }).click();

      await expect(page.getByRole("heading", { name: "Hesabın donduruldu" })).toBeVisible({
        timeout: 20_000,
      });
      expect(hesapDurumu().user?.frozenAt).toBeTruthy();

      await page.getByRole("button", { name: "Hesabı yeniden etkinleştir" }).click();
      await expect(page.getByRole("heading", { name: "Hesabın donduruldu" })).toBeHidden({
        timeout: 20_000,
      });
      await expect(page.getByRole("heading", { name: "Hesap güvenliği" })).toBeVisible({
        timeout: 20_000,
      });
      expect(hesapDurumu().user?.frozenAt).toBeNull();
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("kullanıcı hesap silme sürecini başlatır, oturumu kapanır", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await guvenlikAyarlari(page);
      await page.getByRole("button", { name: "Silme talebi oluştur", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("Silme onayı").fill("HESABIMI SIL");
      await dialog.getByRole("button", { name: "Talep oluştur", exact: true }).click();

      await expect(page).toHaveURL(/\/giris\?silme=1/, { timeout: 20_000 });
      expect(hesapDurumu().user?.deletionRequestedAt).toBeTruthy();
      const oturum = await context.request.get("/api/auth/get-session");
      expect(await oturum.json()).toBeNull();
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("silinme sürecindeki kullanıcı talebini iptal eder ve hesabı açılır", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    const ilk = await hesapAc(browser, baseURL);
    await guvenlikAyarlari(ilk.page);
    await ilk.page.getByRole("button", { name: "Silme talebi oluştur", exact: true }).click();
    const dialog = ilk.page.getByRole("dialog");
    await dialog.getByLabel("Silme onayı").fill("HESABIMI SIL");
    await dialog.getByRole("button", { name: "Talep oluştur", exact: true }).click();
    await expect(ilk.page).toHaveURL(/\/giris\?silme=1/, { timeout: 20_000 });
    await ilk.context.close();

    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await expect(
        page.getByRole("heading", { name: "Hesabın silinme sürecinde" }),
      ).toBeVisible({ timeout: 20_000 });

      await page.getByRole("button", { name: "Silme talebini iptal et" }).click();
      await expect(
        page.getByRole("heading", { name: "Hesabın silinme sürecinde" }),
      ).toBeHidden({ timeout: 20_000 });
      expect(hesapDurumu().user?.deletionRequestedAt).toBeNull();
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("bekleme süresi dolan hesap kalıcı olarak silinir", async ({ browser, baseURL }) => {
    hesapBetik("hazirla");
    const ilk = await hesapAc(browser, baseURL);
    const istek = await ilk.context.request.post("/api/account/delete", {
      data: { confirmation: "HESABIMI SIL" },
    });
    expect(istek.ok()).toBeTruthy();
    await ilk.context.close();

    hesapBetik("silme-suresi-doldu");

    const ikinci = await hesapAc(browser, baseURL);
    try {
      // Durum uç noktası süresi dolmuş silmeyi kendiliğinden sonlandırır (cron bağımsız güvence).
      const durum = await ikinci.context.request.get("/api/account/status");
      expect(durum.ok()).toBeTruthy();
      const govde = (await durum.json()) as { signedIn: boolean };
      expect(govde.signedIn).toBe(false);
      expect(hesapDurumu().user?.deletedAt).toBeTruthy();
      expect(hesapDurumu().user?.email).toMatch(/@deleted\.serialanime\.invalid$/);

      const tekrar = await ikinci.context.request.post("/api/auth/sign-in/email", {
        data: { email: HESAP.email, password: HESAP.password },
      });
      expect(tekrar.ok()).toBeFalsy();
    } finally {
      await ikinci.context.close();
      hesapBetik("temizle");
    }
  });

  test("kullanıcı geçici ban alır; ekran ve API erişimi kapanır", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    hesapBetik("ban", "temp_ban", "E2E geçici ceza", "60");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await expect(
        page.getByRole("heading", { name: /Hesabın yasaklandı/ }),
      ).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText("Geçici ban", { exact: true })).toBeVisible();
      await expect(page.getByText("E2E geçici ceza", { exact: true })).toBeVisible();
      await expect(page.getByText("Banlı", { exact: true })).toBeVisible();

      const deneme = await context.request.post("/api/posts", {
        data: { body: "Banlı kullanıcı gönderi denemesi" },
      });
      expect([401, 403]).toContain(deneme.status());
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("geçici banın süresi dolunca kısıtlar kendiliğinden kalkar", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    hesapBetik("ban", "temp_ban", "E2E süreli ceza", "60");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await expect(
        page.getByRole("heading", { name: /Hesabın yasaklandı/ }),
      ).toBeVisible({ timeout: 20_000 });

      hesapBetik("suresi-doldu");
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: /Hesabın yasaklandı/ })).toBeHidden({
        timeout: 20_000,
      });

      const durum = await context.request.get("/api/account/status");
      const govde = (await durum.json()) as { banned: boolean };
      expect(govde.banned).toBe(false);
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("kullanıcı kalıcı ban alır ve kalıcı ban bilgisi gösterilir", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    hesapBetik("ban", "perma_ban", "E2E kalıcı ceza");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await expect(
        page.getByRole("heading", { name: /Hesabın yasaklandı/ }),
      ).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText("Kalıcı ban", { exact: true })).toBeVisible();
      await expect(page.getByText("E2E kalıcı ceza", { exact: true })).toBeVisible();
      await expect(page.getByText("Süresiz (kalıcı)", { exact: true })).toBeVisible();
      await expect(page.getByText("Banlı", { exact: true })).toBeVisible();
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("banlı kullanıcı itiraz ekranına erişir ve itiraz gönderir", async ({
    browser,
    baseURL,
  }) => {
    hesapBetik("hazirla");
    hesapBetik("ban", "perma_ban", "E2E itiraz cezası");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await expect(
        page.getByRole("heading", { name: /Hesabın yasaklandı/ }),
      ).toBeVisible({ timeout: 20_000 });

      await page.getByRole("button", { name: "İtiraz et", exact: true }).click();
      await page
        .getByLabel("İtiraz gerekçen")
        .fill("Bu yasak kararı hatalıdır; tekrar incelenmesini istiyorum.");
      await page.getByRole("button", { name: "İtirazı gönder", exact: true }).click();

      await expect(page.getByText("İtirazın alındı.")).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("status").filter({ hasText: /İtirazın:/ })).toBeVisible();
      expect(hesapDurumu().sanctions[0]?.appealStatus).toBe("pending");
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });

  test("yetkisiz kullanıcı yönetici işlemi yapamaz", async ({ browser, baseURL }) => {
    hesapBetik("hazirla");
    const { context, page } = await hesapAc(browser, baseURL);
    try {
      const yaptirim = await context.request.post("/api/admin/sanctions", {
        data: { username: "demo", type: "warn", reason: "Yetkisiz deneme" },
      });
      expect(yaptirim.status()).toBe(403);

      const sohbetToken = await context.request.get(
        `/api/realtime/token?scope=chat&room=${randomUUID()}`,
      );
      expect(sohbetToken.status()).toBe(403);

      await page.goto("/moderasyon/yaptirimlar", { waitUntil: "domcontentloaded" });
      await katmanlariKapat(page);
      await expect(
        page.getByRole("heading", { name: "Bu sayfaya erişim yetkin yok" }),
      ).toBeVisible({ timeout: 20_000 });
    } finally {
      await context.close();
      hesapBetik("temizle");
    }
  });
});
