import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * Oynatıcı uçtan uca (talimat §7 ve §20).
 *
 * Köprü anahtarı (PLAYER_GITHUB_TOKEN) olmadan gerçek sağlayıcı kaynağı çözülemiyor; bu yüzden test
 * `player_stream_cache` tablosuna geçici bir MP4 yazıp oynatıcının kendi akışını (imzalı medya
 * proxy'si dâhil) sınar. Test sonunda kaynak ve test ilerlemesi silinir.
 */
const BOLUM_YOLU = "/anime/one-piece-21/bolum/1";

function betik(komut: string): string {
  return execFileSync(
    "node",
    ["--env-file-if-exists=../../.env", "--import", "tsx", "scripts/e2e-player-source.mts", komut],
    { cwd: process.cwd(), encoding: "utf8" },
  );
}

test.describe("oynatıcı", () => {
  test.beforeAll(() => {
    betik("ac");
  });

  test.afterAll(() => {
    betik("kapat");
  });

  test("ayar menüsü açılır, hız seçilir ve kapanır", async ({ page }) => {
    betik("ac");
    await page.goto(BOLUM_YOLU);
    await katmanlariKapat(page);
    await page.waitForFunction(() => (document.querySelector("video")?.duration ?? 0) > 1, null, {
      timeout: 45_000,
    });

    // Kontroller oynatma sırasında kendiliğinden gizlenir; dokunmatik bağlamda hover
    // çalışmadığı için oynatıcıyı odaklayarak geri getiriyoruz (onFocus → showControls).
    await page.locator("div[aria-label$='bölüm oynatıcısı']").first().focus();
    await page.getByRole("button", { name: "Ayarlar", exact: true }).click();
    await expect(page.getByText("Oynatma hızı")).toBeVisible();

    const hiz = page.getByRole("button", { name: "1.5x", exact: true });
    await hiz.click();
    await expect(hiz).toHaveAttribute("aria-pressed", "true");

    // Karartma tüm oynatıcıyı kaplar; mobilde menü paneli ortayı kapatabildiği için sol üstten tıkla.
    await page.getByRole("button", { name: "Menüyü kapat" }).click({ position: { x: 6, y: 6 } });
    await expect(page.getByText("Oynatma hızı")).toBeHidden();
  });

  test("hak sahibi talebiyle kaldırılan bölüm oynatılmaz", async ({ page }) => {
    betik("engelle");
    try {
      await page.goto(BOLUM_YOLU);
      await katmanlariKapat(page);
      // /api/player/stream 451 döner; oynatıcı nedeni kullanıcıya yazar.
      await expect(page.getByText(/hak sahibinin talebiyle kaldırıldı/)).toBeVisible({
        timeout: 30_000,
      });
    } finally {
      betik("engeli-kaldir");
    }
  });

  test("kontrol çubuğundan sarma videoyu ileri alır", async ({ page }) => {
    betik("ac");
    await page.goto(BOLUM_YOLU);
    await katmanlariKapat(page);
    await page.waitForFunction(() => (document.querySelector("video")?.duration ?? 0) > 20, null, {
      timeout: 45_000,
    });

    // Otomatik oynatma zamanı kendiliğinden ilerletmesin: duraklat.
    await page.evaluate(() => document.querySelector("video")?.pause());
    const once = await page.evaluate(() => document.querySelector("video")?.currentTime ?? 0);

    // İlerleme çubuğunun ortasına tıkla: video süresinin yarısına sarmalı.
    const cubuk = page.getByRole("slider", { name: /İlerleme:/ });
    const kutu = await cubuk.boundingBox();
    expect(kutu, "ilerleme çubuğu görünür olmalı").not.toBeNull();
    await cubuk.click({ position: { x: (kutu?.width ?? 0) / 2, y: (kutu?.height ?? 0) / 2 } });

    await expect
      .poll(() => page.evaluate(() => document.querySelector("video")?.currentTime ?? 0))
      .toBeGreaterThan(once + 3);
  });

  test("videoyu oynatır, ilerlemeyi kaydeder ve kaldığı yerden devam eder", async ({ page }) => {
    // Önceki testlerin otomatik oynatması ilerleme bırakmış olabilir; bu test sıfırdan başlasın.
    betik("ac");
    await page.goto(BOLUM_YOLU);
    await katmanlariKapat(page);

    const video = page.locator("video");
    await expect(video).toBeVisible({ timeout: 30_000 });
    // Medya imzalı proxy'den geçti ve süre okunabildi.
    await page.waitForFunction(() => (document.querySelector("video")?.duration ?? 0) > 1, null, {
      timeout: 45_000,
    });

    // Oynatıcı hazır olunca kendiliğinden başlar (sesli autoplay engellenirse sessize alıp dener).
    await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) > 6, null, {
      timeout: 45_000,
    });

    // Sayfadan ayrılmak ilerlemeyi zorla kaydeder (persist(true)).
    await page.goto("/topluluk", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1_500);

    const kayit = JSON.parse(betik("durum")) as { positionSec: number | null };
    expect(kayit.positionSec, "izleme ilerlemesi veritabanına yazılmalı").toBeGreaterThan(4);

    // Aynı bölüm yeniden açıldığında kaldığı yerden devam eder.
    await page.goto(BOLUM_YOLU);
    await katmanlariKapat(page);
    await page.waitForFunction(() => (document.querySelector("video")?.currentTime ?? 0) >= 4, null, {
      timeout: 45_000,
    });
  });
});
