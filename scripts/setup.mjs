#!/usr/bin/env node
/**
 * Codespaces açılınca `.devcontainer/devcontainer.json` tarafından kendiliğinden çalışır (elle: pnpm bootstrap).
 * Yalnızca pnpm'i ve bağımlılıkları kurar. Ortam değişkenleri (DATABASE_URL, BETTER_AUTH_SECRET …) ve veritabanı
 * migration'ları BURADA yönetilmez: hepsi Vercel'de — değişkenler Vercel ortam ayarlarından, migration dağıtım
 * sırasında (bkz. scripts/vercel-build.mjs). Yerel `.env` dosyası kullanılmaz.
 * Her çalıştırmada güvenle tekrarlanabilir; hata verip kapsayıcı oluşturmayı bozmaz.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const say = (message) => console.log(`[kurulum] ${message}`);
const warn = (message) => console.warn(`[kurulum] ⚠ ${message}`);
const shell = process.platform === "win32";
const run = (command, args) => spawnSync(command, args, { cwd: root, stdio: "inherit", shell }).status === 0;
const quiet = (command, args) => spawnSync(command, args, { cwd: root, stdio: "ignore", shell }).status === 0;

function ensurePnpm() {
  if (quiet("pnpm", ["--version"])) return true;
  const pinned = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).packageManager ?? "pnpm@10";
  const version = pinned.replace(/^pnpm@/, "").split("+")[0];
  say(`pnpm ${version} kuruluyor…`);
  return (
    (quiet("corepack", ["enable"]) && quiet("pnpm", ["--version"])) ||
    (quiet("sudo", ["-n", "corepack", "enable"]) && quiet("pnpm", ["--version"])) ||
    (run("npm", ["install", "-g", `pnpm@${version}`]) && quiet("pnpm", ["--version"]))
  );
}

try {
  say("SerialAnime kurulumu başlıyor…");
  if (!ensurePnpm()) {
    warn("pnpm kurulamadı. Elle:  npm i -g pnpm@10  — sonra  pnpm bootstrap");
  } else {
    say("Bağımlılıklar kuruluyor…");
    if (!run("pnpm", ["install", "--prefer-offline"])) warn("pnpm install hata verdi; yukarıdaki çıktıya bak.");
    say("Hazır. Kodu düzenleyip GitHub'a gönder; ortam değişkenleri, migration ve yayın Vercel'de.");
  }
} catch (error) {
  warn(`Beklenmeyen hata: ${error instanceof Error ? error.message : error}`);
}
process.exit(0);
