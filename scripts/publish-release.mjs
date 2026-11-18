#!/usr/bin/env node
/**
 * Sürüm yayınlama — APK/IPA'yı siteye yerleştirir ve künyeyi tek kaynaktan günceller.
 *
 * Neden var: `lib/app/release.ts` indirme sayfasının ve uygulama içi güncelleme denetiminin
 * okuduğu TEK kaynaktır. Boyut ve SHA-256 elle yazılırsa bir gün dosyayla uyuşmaz ve indirme
 * doğrulaması yanlış olur. Bu betik değerleri DERLENEN dosyadan okur.
 *
 * Kullanım:
 *   node scripts/publish-release.mjs --platform android --artifact dist/SerialAnime.apk \
 *     --notes "Satır 1|Satır 2"
 *   node scripts/publish-release.mjs --platform ios --artifact SerialAnime-unsigned.ipa
 *
 * Yaptıkları:
 *   1. `apps/mobile/app.json`'dan sürüm bilgisini okur (version, android.versionCode, ios.buildNumber).
 *   2. Dosyayı `apps/web/public/downloads/SerialAnime-<sürüm>…` olarak kopyalar.
 *   3. `apps/web/lib/app/release.ts` içindeki ilgili kaydın alanlarını gerçek değerlerle yazar.
 *
 * Commit/push YAPMAZ: hangi dosyaların değiştiğini yazar, gerisini çağıran (CI) yapar.
 */
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback = null) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  return value && !value.startsWith("--") ? value : true;
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const platform = arg("platform");
if (platform !== "android" && platform !== "ios") fail("--platform android|ios zorunlu");

const artifact = arg("artifact");
if (typeof artifact !== "string") fail("--artifact <dosya yolu> zorunlu");

const artifactPath = resolve(process.cwd(), artifact);
let bytes;
try {
  bytes = statSync(artifactPath);
} catch {
  fail(`Dosya bulunamadı: ${artifactPath}`);
}
if (!bytes.isFile() || bytes.size < 1024) fail(`Dosya geçersiz: ${artifactPath}`);

const appJson = JSON.parse(readFileSync(join(ROOT, "apps/mobile/app.json"), "utf8")).expo;
const versionName = String(appJson.version);
const versionCode = Number(appJson.android?.versionCode ?? 0);
const buildNumber = String(appJson.ios?.buildNumber ?? "");
if (!versionName || !/^\d+\.\d+\.\d+$/.test(versionName)) fail(`app.json sürümü geçersiz: ${versionName}`);

const digest = createHash("sha256").update(readFileSync(artifactPath)).digest("hex");
const sizeBytes = bytes.size;
const publishedAt = new Date().toISOString().slice(0, 10);

const fileName =
  platform === "android" ? `SerialAnime-${versionName}.apk` : `SerialAnime-${versionName}-unsigned.ipa`;

// Harici barındırma (örn. 100 MB git sınırını aşan universal APK): dosya repoya
// kopyalanmaz, verilen URL künyeye yazılır.
const externalUrl = arg("external-url");
if (typeof externalUrl === "string" && externalUrl.trim().length > 0) {
  console.log(`  harici URL : ${externalUrl}`);
} else {
  const downloads = join(ROOT, "apps/web/public/downloads");
  mkdirSync(downloads, { recursive: true });
  copyFileSync(artifactPath, join(downloads, fileName));
}

const releaseFile = join(ROOT, "apps/web/lib/app/release.ts");
let source = readFileSync(releaseFile, "utf8");

/** Kaydın gövdesini (`export const X_RELEASE … };`) bulur. */
function objectBlock(text, constName) {
  const start = text.indexOf(`export const ${constName}`);
  if (start === -1) fail(`release.ts içinde ${constName} bulunamadı`);
  const end = text.indexOf("\n};", start);
  if (end === -1) fail(`release.ts içinde ${constName} bloğu kapanmıyor`);
  return { start, end: end + 3 };
}

/** Tek bir alanın değerini (dize ya da sayı) değiştirir; alan yoksa hata verir. */
function setField(block, key, literal) {
  const pattern = new RegExp(`(\\n\\s*${key}:\\s*)(?:"[^"]*"|'[^']*'|\\[[\\s\\S]*?\\]|\\d+)`, "m");
  if (!pattern.test(block)) fail(`release.ts: ${key} alanı bulunamadı`);
  return block.replace(pattern, `$1${literal}`);
}

function asString(value) {
  return JSON.stringify(value);
}

const notes = arg("notes");
const noteList =
  typeof notes === "string" && notes.trim().length > 0
    ? notes
        .split("|")
        .map((line) => line.trim())
        .filter(Boolean)
    : null;

const constName = platform === "android" ? "ANDROID_RELEASE" : "IOS_RELEASE";
const { start, end } = objectBlock(source, constName);
let block = source.slice(start, end);

block = setField(block, "versionName", asString(versionName));
if (platform === "android") {
  block = setField(block, "versionCode", String(versionCode));
  block = setField(block, "apkPath", asString(typeof externalUrl === "string" && externalUrl.trim().length > 0 ? externalUrl.trim() : `/downloads/${fileName}`));
} else {
  block = setField(block, "buildNumber", asString(buildNumber || String(versionCode)));
  block = setField(block, "ipaPath", asString(typeof externalUrl === "string" && externalUrl.trim().length > 0 ? externalUrl.trim() : `/downloads/${fileName}`));
}
block = setField(block, "sizeBytes", String(sizeBytes));
block = setField(block, "sha256", asString(digest));
block = setField(block, "publishedAt", asString(publishedAt));

if (noteList) {
  const formatted = `[\n${noteList.map((line) => `    ${JSON.stringify(line)},`).join("\n")}\n  ]`;
  block = setField(block, "notes", formatted);
}

source = source.slice(0, start) + block + source.slice(end);
writeFileSync(releaseFile, source);

console.log(`✓ ${platform} sürümü hazır`);
console.log(`  sürüm      : ${versionName}${platform === "android" ? ` (versionCode ${versionCode})` : ` (build ${buildNumber})`}`);
console.log(`  dosya      : apps/web/public/downloads/${fileName}`);
console.log(`  boyut      : ${sizeBytes} bayt`);
console.log(`  sha256     : ${digest}`);
console.log(`  yayın günü : ${publishedAt}`);
console.log(`  künye      : apps/web/lib/app/release.ts → ${constName}`);
