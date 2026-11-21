import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { katmanlariKapat } from "./yardimci";

/**
 * DMCA engelinin YÖNETİM tarafı (talimat §22, kritik akış).
 *
 * Engel yalnızca yazılabiliyordu; yönetici listeyip kaldıramıyordu. Bu dosya iki yolu da gerçek
 * veriyle sınar:
 *  1. Listedeki tek bir engelin elle kaldırılması.
 *  2. Kabul edilmiş talebe karşı bildirim girilmesi → o talebin engelleri kalkar, oynatma döner.
 *
 * Veri `scripts/e2e-dmca.mts` ile hazırlanır/temizlenir; testler sıralı koşar (workers: 1).
 */
const BOLUM_YOLU = "/anime/one-piece-21/bolum/1";

function dmcaBetik(komut: string): string {
  return execFileSync(
    "node",
    ["--env-file-if-exists=../../.env", "--import", "tsx", "scripts/e2e-dmca.mts", komut],
    { cwd: process.cwd(), encoding: "utf8" },
  );
}

function oynaticiBetik(komut: string): string {
  return execFileSync(
    "node",
    ["--env-file-if-exists=../../.env", "--import", "tsx", "scripts/e2e-player-source.mts", komut],
    { cwd: process.cwd(), encoding: "utf8" },
  );
}

interface Durum {
  blocks: { episodeNumber: number | null; reason: string; dmcaRequestId: number | null }[];
  requests: { id: number; status: string }[];
}

test("yönetici engellenen içeriği listeden kaldırır", async ({ page }) => {
  dmcaBetik("hazirla");
  try {
    await page.goto("/moderasyon/raporlar");
    await katmanlariKapat(page);

    const satir = page.getByRole("listitem").filter({ hasText: /E2E elle engel/ });
    await expect(satir).toBeVisible({ timeout: 30_000 });
    await satir.getByRole("button", { name: "Engeli kaldır" }).click();

    await expect(page.getByRole("status").filter({ hasText: /engeli kaldırıldı/ })).toBeVisible();
    await expect(satir).toBeHidden();

    // Gerçek veri: engel veritabanından da düşmüş olmalı.
    const durum = JSON.parse(dmcaBetik("durum")) as Durum;
    expect(durum.blocks.some((block) => block.reason === "E2E elle engel")).toBe(false);
  } finally {
    dmcaBetik("temizle");
  }
});

test("karşı bildirim kabul edilince engel kalkar ve bölüm yeniden oynar", async ({ page }) => {
  dmcaBetik("hazirla");
  try {
    await page.goto("/moderasyon/raporlar");
    await katmanlariKapat(page);

    const talep = page.getByRole("listitem").filter({ hasText: /E2E Hak Sahibi/ });
    await expect(talep).toBeVisible({ timeout: 30_000 });
    await talep.getByRole("button", { name: "Kabul et" }).click();
    await expect(page.getByText(/oynatma engellendi/)).toBeVisible({ timeout: 20_000 });

    const engelSatiri = page.getByRole("listitem").filter({ hasText: /DMCA talebi #\d+/ });
    await expect(engelSatiri).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: "Kabul edilen", exact: true }).click();
    const kabulEdilen = page.getByRole("listitem").filter({ hasText: /E2E Hak Sahibi/ });
    await expect(kabulEdilen).toBeVisible({ timeout: 20_000 });
    await kabulEdilen.getByRole("button", { name: /Karşı bildirimi kabul et/ }).click();

    await expect(page.getByText(/Karşı bildirim kabul edildi: 1 oynatma engeli kaldırıldı/)).toBeVisible();
    await expect(engelSatiri).toBeHidden();

    // Oynatma gerçekten döndü mü? Engel yazılırken önbellek silinmişti; taze kaynak ekleyip açıyoruz.
    oynaticiBetik("ac");
    await page.goto(BOLUM_YOLU);
    await katmanlariKapat(page);
    await page.waitForFunction(() => (document.querySelector("video")?.duration ?? 0) > 1, null, {
      timeout: 45_000,
    });
    await expect(page.getByText(/hak sahibinin talebiyle kaldırıldı/)).toBeHidden();

    const durum = JSON.parse(dmcaBetik("durum")) as Durum;
    expect(durum.blocks.some((block) => block.dmcaRequestId !== null)).toBe(false);
    expect(durum.requests.some((request) => request.status === "counter_noticed")).toBe(true);
  } finally {
    oynaticiBetik("kapat");
    dmcaBetik("temizle");
  }
});
