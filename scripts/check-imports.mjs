#!/usr/bin/env node
/**
 * Import doğrulayıcı: tüm .ts/.tsx dosyalarındaki `@/…`, göreli ve `@serialanime/*` içe aktarmalarının
 * gerçekten var olan bir dosyaya çözüldüğünü denetler. Dosya taşırken/yeniden adlandırırken
 * tip denetimi çalıştırmadan hızlıca bozuk yolları yakalar.   Kullanım: pnpm check:imports
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set(["node_modules", ".next", ".turbo", ".git", "dist", "coverage", ".vercel"]);
const EXT = [".ts", ".tsx", ".mts", ".js", ".mjs", ".json", ".css"];
const WORKSPACE = {
  "@serialanime/shared": "packages/shared/src/index.ts",
  "@serialanime/db": "packages/db/src/index.ts",
};

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(ts|tsx|mts)$/.test(name) && !name.endsWith(".d.ts")) yield full;
  }
}

function resolves(base) {
  if (existsSync(base) && statSync(base).isFile()) return true;
  for (const ext of EXT) if (existsSync(base + ext)) return true;
  for (const ext of EXT) if (existsSync(join(base, "index" + ext))) return true;
  return false;
}

const SPEC = /(?:from\s*|import\s*\(\s*|import\s+|vi\.mock\(\s*)["']([^"']+)["']/g;
let bad = 0;
let checked = 0;

for (const file of walk(root)) {
  const inWeb = file.startsWith(join(root, "apps/web") + "/");
  const src = readFileSync(file, "utf8");
  for (const match of src.matchAll(SPEC)) {
    const spec = match[1];
    let target = null;
    if (spec.startsWith("@/")) {
      if (!inWeb) continue;
      target = join(root, "apps/web", spec.slice(2));
    } else if (spec.startsWith(".")) {
      target = resolve(dirname(file), spec);
    } else {
      const pkg = Object.keys(WORKSPACE).find((p) => spec === p || spec.startsWith(p + "/"));
      if (pkg) target = spec === pkg ? join(root, WORKSPACE[pkg]) : join(root, dirname(dirname(WORKSPACE[pkg])), "src", spec.slice(pkg.length + 1));
    }
    if (!target) continue;
    checked++;
    if (!resolves(target)) {
      bad++;
      console.error(`✗ ${relative(root, file)}: "${spec}" çözümlenemedi`);
    }
  }
}

if (bad) {
  console.error(`\n${bad} bozuk içe aktarma (${checked} denetlendi).`);
  process.exit(1);
}
console.log(`✓ ${checked} içe aktarma denetlendi, hepsi çözümlendi.`);
