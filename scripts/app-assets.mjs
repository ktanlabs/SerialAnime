import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/**
 * Uygulama simgeleri ve açılış ekranları — sitenin logosundan üretilir.
 *
 *   node scripts/app-assets.mjs
 *
 * Çıktı: apps/mobile/assets, apps/tv/assets. Ardından her iki uygulamada
 * `npx capacitor-assets generate --android` (mobilde ayrıca `--ios`) çalıştırılır.
 * `@capacitor/assets` yoksa betik yalnızca kaynak dosyaları üretir.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..");
const logoPath = resolve(repo, "apps/web/public/icons/icon-512.png");
const background = { r: 0x17, g: 0x18, b: 0x1c, alpha: 1 };

if (!existsSync(logoPath)) {
  console.error(`[app-assets] logo bulunamadı: ${logoPath}`);
  process.exit(1);
}

const logo = sharp(logoPath);
const meta = await logo.metadata();
console.log(`[app-assets] kaynak logo ${meta.width}×${meta.height}`);

async function ensure(dir) {
  await mkdir(dir, { recursive: true });
}

/** Simge: 1024×1024, saydam zemin (adaptive icon arka planı ayrı). */
async function writeIcon(dir) {
  await ensure(dir);
  await sharp(logoPath)
    .resize(1024, 1024, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(resolve(dir, "icon-only.png"));

  // Adaptive icon ön planı: güvenli bölgeye (66%) küçültülmüş logo.
  await sharp({
    create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      {
        input: await sharp(logoPath)
          .resize(660, 660, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png()
          .toBuffer(),
        gravity: "centre",
      },
    ])
    .png()
    .toFile(resolve(dir, "icon-foreground.png"));

  await sharp({ create: { width: 1024, height: 1024, channels: 4, background } }).png().toFile(resolve(dir, "icon-background.png"));
}

/** Açılış ekranı: 2732×2732, tema zemini + ortada logo. */
async function writeSplash(dir) {
  await ensure(dir);
  const size = 2732;
  const logoBuffer = await sharp(logoPath).resize(720, 720, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: logoBuffer, gravity: "centre" }])
    .png()
    .toFile(resolve(dir, "splash.png"));
}

/**
 * TV afişi: Android TV ana ekranında 320×180 (xhdpi) gerekir.
 * Metin çizilmez (sistem fontuna bağımlı olmasın); uygulama adı TV arayüzünde afişin altında görünür.
 */
async function writeTvBanner(targetDir) {
  const mobileAssets = resolve(repo, "apps/tv/assets");
  await ensure(mobileAssets);

  const gradient = Buffer.from(
    `<svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
       <defs>
         <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
           <stop offset="0" stop-color="#17181c"/>
           <stop offset="0.55" stop-color="#241a2e"/>
           <stop offset="1" stop-color="#3a1e35"/>
         </linearGradient>
       </defs>
       <rect width="1280" height="720" fill="url(#g)"/>
       <circle cx="1030" cy="360" r="260" fill="#f472b6" opacity="0.13"/>
       <rect x="0" y="0" width="14" height="720" fill="#f472b6" opacity="0.9"/>
     </svg>`,
  );

  const composed = await sharp(gradient)
    .composite([
      {
        input: await sharp(logoPath).resize(330, 330, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(),
        left: 110,
        top: 195,
      },
    ])
    .png()
    .toBuffer();

  await sharp(composed).resize(320, 180).png().toFile(resolve(mobileAssets, "tv-banner.png"));

  if (targetDir) {
    await ensure(targetDir);
    await copyFile(resolve(mobileAssets, "tv-banner.png"), resolve(targetDir, "tv_banner.png"));
  }
}

await writeIcon(resolve(repo, "apps/mobile/assets"));
await writeSplash(resolve(repo, "apps/mobile/assets"));
await writeIcon(resolve(repo, "apps/tv/assets"));
await writeTvBanner(resolve(repo, "apps/tv/android/app/src/main/res/drawable-xhdpi"));

// Adaptive icon zemini için renk kaynağı.
const valuesDir = resolve(repo, "apps/mobile/android/app/src/main/res/values");
await ensure(valuesDir);
await writeFile(resolve(valuesDir, "ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#17181C</color>\n</resources>\n`);

console.log("[app-assets] simgeler, açılış ekranı ve TV afişi üretildi.");
