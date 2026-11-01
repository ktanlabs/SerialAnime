#!/usr/bin/env node
/**
 * Vercel derleme adımı (apps/web/vercel.json `buildCommand`).
 *  - Production dağıtımında ve DATABASE_URL varsa önce migration'ları uygular (idempotent).
 *    Preview dağıtımları veritabanına DOKUNMAZ (preview'un DATABASE_URL'i yanlışlıkla prod'u gösterebilir).
 *    Migration başarısız olursa derleme durur: şemayla uyumsuz kod yayına çıkmaz.
 *  - Ardından Next.js uygulamasını derler.
 *  `db:generate` bilerek YOK: migration dosyaları Codespaces'te üretilip repoya commit edilir.
 */
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const run = (args) => spawnSync("pnpm", args, { cwd: root, stdio: "inherit" }).status ?? 1;

const production = process.env.VERCEL_ENV === "production";
if (process.env.DATABASE_URL && (production || process.env.RUN_MIGRATIONS === "1")) {
  console.log("[vercel-build] Migration'lar uygulanıyor…");
  if (run(["db:migrate"]) !== 0) {
    console.error("[vercel-build] Migration başarısız; derleme durduruldu.");
    process.exit(1);
  }
} else {
  console.log("[vercel-build] Migration atlandı (production değil ya da DATABASE_URL yok).");
}

process.exit(run(["--filter", "@serialanime/web", "build"]));
