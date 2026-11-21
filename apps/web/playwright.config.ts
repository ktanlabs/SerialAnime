import { defineConfig, devices } from "@playwright/test";

/**
 * Uçtan uca (E2E) testler — talimat §22: kritik kullanıcı akışlarını otomatik doğrula.
 *
 * Testler kendi Next.js sunucusunu 3100 portunda başlatır; geliştirme sunucusu (3000) ile
 * çakışmaz. `NEXT_PUBLIC_SITE_URL` bu sunucunun kendi adresine ayarlanır: Better Auth,
 * oturum açma isteğinin Origin başlığını bu adresle karşılaştırır.
 *
 * Koşum: `pnpm --filter @serialanime/web test:e2e`
 * (ilk kez: `pnpm exec playwright install chromium`).
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

/** Oturum açmış kullanıcının çerezleri; `kurulum` projesi üretir. */
export const AUTH_FILE = "e2e/.auth/kullanici.json";

export default defineConfig({
  testDir: "./e2e",
  // Tek test kullanıcısı ve gerçek veritabanı yazımları var: sıralı koşum belirlenimci kalır.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      // Test kullanıcısını hazırlar ve oturum çerezlerini diske yazar.
      name: "kurulum",
      testMatch: /kurulum\.spec\.ts/,
    },
    {
      name: "masaustu",
      dependencies: ["kurulum"],
      testIgnore: /kurulum\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], storageState: AUTH_FILE },
    },
    {
      name: "mobil",
      dependencies: ["kurulum"],
      testIgnore: /kurulum\.spec\.ts/,
      use: { ...devices["Pixel 5"], storageState: AUTH_FILE },
    },
  ],
  webServer: {
    command: `pnpm exec next dev -H 127.0.0.1 -p ${PORT}`,
    url: `${BASE_URL}/giris`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      NEXT_PUBLIC_SITE_URL: BASE_URL,
      BETTER_AUTH_URL: BASE_URL,
    },
  },
});
