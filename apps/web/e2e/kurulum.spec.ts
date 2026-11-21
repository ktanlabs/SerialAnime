import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { expect, request, test as setup } from "@playwright/test";
import { AUTH_FILE } from "../playwright.config";
import { katmanlariKapat } from "./yardimci";

const EMAIL = process.env.E2E_USER_EMAIL ?? "e2e@serialanime.test";
const PASSWORD = process.env.E2E_USER_PASSWORD ?? "E2E-Test-Sifre-2026";

/**
 * Diğer projelerden önce çalışır: test kullanıcısını veritabanına yazar, API üzerinden oturum
 * açar ve çerezleri `AUTH_FILE` dosyasına bırakır.
 *
 * Giriş API ile yapılıyor çünkü giriş formunun kendisi `giris.spec.ts` içinde ayrıca test ediliyor;
 * burada amaç her testin oturumlu başlaması.
 */
setup("doğrulanmış test kullanıcısını hazırla ve oturum aç", async ({ baseURL, browser }) => {
  execFileSync(
    "node",
    ["--env-file-if-exists=../../.env", "--import", "tsx", "scripts/e2e-seed.mts"],
    { cwd: process.cwd(), stdio: "inherit" },
  );

  const api = await request.newContext({ baseURL });
  try {
    const response = await api.post("/api/auth/sign-in/email", {
      data: { email: EMAIL, password: PASSWORD },
    });
    expect(response.ok(), `Giriş başarısız (HTTP ${response.status()})`).toBeTruthy();

    const session = await api.get("/api/auth/get-session");
    expect((await session.json())?.user?.email).toBe(EMAIL);

    await mkdir(dirname(AUTH_FILE), { recursive: true });
    await api.storageState({ path: AUTH_FILE });
  } finally {
    await api.dispose();
  }

  // İlk ziyaret rehberi ve duyuru penceresi bir kez kapatılır: kapandıkları cihazda
  // (localStorage / sunucudaki `popup_seen`) hatırlanır ve sonraki testleri engellemez.
  const context = await browser.newContext({ baseURL, storageState: AUTH_FILE });
  try {
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "domcontentloaded" });
    // Tur 1,4 sn sonra açılır; açılmazsa beklemeden devam et.
    await page
      .getByRole("dialog")
      .first()
      .waitFor({ state: "visible", timeout: 4_000 })
      .catch(() => undefined);
    await katmanlariKapat(page);
    await page.waitForTimeout(500);
    await katmanlariKapat(page);

    await context.storageState({ path: AUTH_FILE });
  } finally {
    await context.close();
  }
});
