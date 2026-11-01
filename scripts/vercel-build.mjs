#!/usr/bin/env node
/**
 * Vercel derleme adımı (apps/web/vercel.json `buildCommand`). Veritabanı migration'ları BURADA, dağıtım sırasında
 * uygulanır; adres Vercel ortam değişkenlerinden okunur (DATABASE_URL / DATABASE_URL_UNPOOLED …). Codespaces'te
 * migration çalıştırılmaz.
 *  - Production dağıtımında migration her zaman çalışır; başarısız olursa derleme DURUR (şemayla uyumsuz kod yayına çıkmaz).
 *  - Preview dağıtımları veritabanına dokunmaz (preview'un adresi prod'u gösteriyor olabilir).
 *    Preview'da da istenirse Vercel'de RUN_MIGRATIONS=1 tanımlayın.
 *  `db:generate` bilerek YOK: migration dosyaları Codespaces'te üretilip repoya commit edilir.
 */
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const run = (args) => spawnSync("pnpm", args, { cwd: root, stdio: "inherit" }).status ?? 1;

const environment = process.env.VERCEL_ENV ?? "local";
if (environment === "production" || process.env.RUN_MIGRATIONS === "1") {
  console.log(`[vercel-build] Migration'lar uygulanıyor (ortam: ${environment})…`);
  if (run(["db:migrate"]) !== 0) {
    console.error("[vercel-build] Migration başarısız; derleme durduruldu. Ayrıntı için yukarıdaki [migrate] satırlarına bakın.");
    process.exit(1);
  }
} else {
  console.log(`[vercel-build] Migration atlandı (ortam: ${environment}; yalnızca production'da çalışır).`);
}

process.exit(run(["--filter", "@serialanime/web", "build"]));
