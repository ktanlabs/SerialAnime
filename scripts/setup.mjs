#!/usr/bin/env node
/**
 * Tek komutluk (aslında sıfır komutluk) kurulum. Codespaces açılınca `.devcontainer/devcontainer.json`
 * bunu kendiliğinden çalıştırır; elle de çalıştırılabilir:  pnpm bootstrap
 *
 * Her çalıştırmada GÜVENLE tekrarlanabilir (idempotent):
 *  1. pnpm yoksa kurar.
 *  2. Kök `.env` yoksa `.env.example`'dan üretir; boş sırları (auth, cron, realtime) rastgele doldurur,
 *     Codespaces'teyse `NEXT_PUBLIC_SITE_URL`'i yönlendirilmiş adrese ayarlar.
 *  3. Bağımlılıkları kurar.
 *  4. `DATABASE_URL` varsa veritabanı migration'larını uygular.
 * Hiçbir adım hata verip kapsayıcı oluşturmayı bozmaz; sorunlar uyarı olarak yazılır.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(root, ".env");
const say = (message) => console.log(`[kurulum] ${message}`);
const warn = (message) => console.warn(`[kurulum] ⚠ ${message}`);
const run = (command, args) =>
  spawnSync(command, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" }).status === 0;
const quiet = (command, args) =>
  spawnSync(command, args, { cwd: root, stdio: "ignore", shell: process.platform === "win32" }).status === 0;

/* 1) pnpm */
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

/* 2) .env */
function codespacesUrl() {
  const name = process.env.CODESPACE_NAME;
  if (!name) return null;
  const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN ?? "app.github.dev";
  return `https://${name}-3000.${domain}`;
}

function ensureEnvFile() {
  if (!existsSync(envPath)) {
    copyFileSync(resolve(root, ".env.example"), envPath);
    say(".env oluşturuldu (.env.example'dan).");
  }
  const original = readFileSync(envPath, "utf8");
  let text = original;

  for (const key of ["BETTER_AUTH_SECRET", "CRON_SECRET", "REALTIME_TOKEN_SECRET"]) {
    if (process.env[key]) continue; // Codespaces/Vercel sırrı zaten var
    const empty = new RegExp(`^${key}=\\s*$`, "m");
    if (empty.test(text)) text = text.replace(empty, `${key}=${randomBytes(32).toString("hex")}`);
  }

  const site = codespacesUrl();
  if (site && !process.env.NEXT_PUBLIC_SITE_URL) {
    // Yalnızca varsayılan/eski Codespaces değeri güncellenir; elle yazılmış özel adrese dokunulmaz.
    text = text.replace(/^NEXT_PUBLIC_SITE_URL=(?:\s*|http:\/\/localhost:3000|https:\/\/[^\s]*\.app\.github\.dev)$/m, `NEXT_PUBLIC_SITE_URL=${site}`);
  }

  if (text !== original) writeFileSync(envPath, text);
}

function databaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const match = readFileSync(envPath, "utf8").match(/^DATABASE_URL=(.+)$/m);
  return match?.[1]?.trim().replace(/^["']|["']$/g, "") ?? "";
}

/* Akış */
try {
  say("SerialAnime kurulumu başlıyor…");
  if (!ensurePnpm()) {
    warn("pnpm kurulamadı. Elle:  npm i -g pnpm@10  — sonra  pnpm bootstrap");
    process.exit(0);
  }

  ensureEnvFile();

  say("Bağımlılıklar kuruluyor…");
  if (!run("pnpm", ["install", "--prefer-offline"])) warn("pnpm install hata verdi; yukarıdaki çıktıya bak.");

  if (databaseUrl()) {
    say("Veritabanı migration'ları uygulanıyor…");
    if (!run("pnpm", ["db:migrate"])) warn("Migration hata verdi (DATABASE_URL doğru mu?). Düzeltince:  pnpm db:migrate");
  } else {
    warn(
      [
        "DATABASE_URL tanımlı değil — site açılır ama veritabanı gerektiren sayfalar çalışmaz.",
        "   1) neon.tech'te ücretsiz proje aç, 'Connection string'i kopyala.",
        "   2) GitHub → Settings → Codespaces → Secrets bölümüne DATABASE_URL olarak ekle (repoya erişim ver)",
        "      ya da kök .env dosyasındaki DATABASE_URL= satırına yapıştır.",
        "   3) Codespace'i yeniden başlat: migration'lar kendiliğinden uygulanır.",
      ].join("\n"),
    );
  }

  say("Hazır. Geliştirme sunucusu otomatik başlar (http://localhost:3000).");
} catch (error) {
  warn(`Beklenmeyen hata: ${error instanceof Error ? error.message : error}`);
}
process.exit(0);
