#!/usr/bin/env node
/**
 * Cloudflare Workers Builds derleme adımı. Cloudflare panelindeki Build command: `pnpm run cf:build`.
 * Vercel'deki scripts/vercel-build.mjs'in karşılığı: production dalında (main) migration'ları
 * derlemeden önce uygular; başarısız olursa derleme durur. Diğer dallarda migration atlanır
 * (istenirse RUN_MIGRATIONS=1 ile açılır).
 */
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const run = (args) => spawnSync("pnpm", args, { cwd: root, stdio: "inherit" }).status ?? 1;

const branch = process.env.WORKERS_CI_BRANCH ?? process.env.CF_PAGES_BRANCH ?? "";
const isProduction = branch === "main";

// Teşhis: build ortamına ulaşan ilgili değişkenlerin yalnızca ADLARINI yazdır (değerler gizli).
const relevant = Object.keys(process.env)
  .filter((key) => /^(DATABASE_URL|POSTGRES_URL|NEON_|BETTER_AUTH_|NEXT_PUBLIC_|CRON_SECRET|SITE_URL|IS_PRODUCTION_DEPLOY|RUN_MIGRATIONS)/.test(key))
  .sort();
console.log(`[cf-build] Build ortamındaki ilgili değişkenler: ${relevant.length ? relevant.join(", ") : "(yok)"}`);

if (isProduction || process.env.RUN_MIGRATIONS === "1") {
  console.log(`[cf-build] Migration'lar uygulanıyor (dal: ${branch || "bilinmiyor"})…`);
  if (run(["db:migrate"]) !== 0) {
    console.error("[cf-build] Migration başarısız; derleme durduruldu. Ayrıntı için yukarıdaki [migrate] satırlarına bakın.");
    process.exit(1);
  }
} else {
  console.log(`[cf-build] Migration atlandı (dal: ${branch || "bilinmiyor"}; yalnızca main dalında çalışır).`);
}

process.exit(run(["--filter", "@serialanime/web", "cf:build"]));
