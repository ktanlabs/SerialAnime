import { execFileSync } from "node:child_process";
import { devices, expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

export const HESAP = {
  email: "e2e-hesap@serialanime.test",
  username: "e2e_hesap",
  password: "E2E-Hesap-Sifre-2026",
};

export interface HesapDurumu {
  user: {
    id: string;
    email: string;
    username: string | null;
    frozenAt: string | null;
    deletionRequestedAt: string | null;
    deletedAt: string | null;
    bio: string | null;
  } | null;
  sanctions: {
    id: number;
    type: string;
    reason: string;
    expiresAt: string | null;
    revokedAt: string | null;
    appealStatus: string | null;
  }[];
}

/** `scripts/e2e-hesap.mts` komutunu çalıştırır; JSON döndüren komutlar için `hesapDurumu` var. */
export function hesapBetik(...args: string[]): string {
  return execFileSync(
    "node",
    ["--env-file-if-exists=../../.env", "--import", "tsx", "scripts/e2e-hesap.mts", ...args],
    { cwd: process.cwd(), encoding: "utf8" },
  );
}

export function hesapDurumu(): HesapDurumu {
  return JSON.parse(hesapBetik("durum")) as HesapDurumu;
}

/** Yeni tarayıcı bağlamı açar ve API üzerinden `e2e_hesap` hesabıyla oturum açar. */
export async function hesapAc(
  browser: Browser,
  baseURL: string | undefined,
): Promise<{ context: BrowserContext; page: Page }> {
  // "mobil" projesinde gerçek Pixel 5 görünümü kullan: hesap ekranları mobilde de doğrulansın.
  const mobil = test.info().project.name === "mobil";
  const { defaultBrowserType: _browser, ...pixel } = devices["Pixel 5"];
  const context = await browser.newContext({ baseURL, ...(mobil ? pixel : {}) });
  const response = await context.request.post("/api/auth/sign-in/email", {
    data: { email: HESAP.email, password: HESAP.password },
  });
  expect(response.ok(), `e2e_hesap girişi başarısız (HTTP ${response.status()})`).toBeTruthy();
  const page = await context.newPage();
  return { context, page };
}

/** Ayarlar → Güvenlik bölümünü açar. */
export async function guvenlikAyarlari(page: Page): Promise<void> {
  await page.goto("/ayarlar?bolum=guvenlik", { waitUntil: "domcontentloaded" });
  await katmanlariKapat(page);
  await expect(page.getByRole("heading", { name: "Hesap güvenliği" })).toBeVisible({
    timeout: 30_000,
  });
}
