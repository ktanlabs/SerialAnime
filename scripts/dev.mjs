#!/usr/bin/env node
/** Geliştirme sunucusunu başlatır; 3000 portu doluysa (zaten çalışıyor) sessizce çıkar. */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const portFree = await new Promise((done) => {
  const probe = createServer().once("error", () => done(false)).once("listening", () => probe.close(() => done(true)));
  probe.listen(3000);
});
if (!portFree) {
  console.log("[dev] 3000 portu dolu — sunucu zaten çalışıyor.");
  process.exit(0);
}

if (!existsSync(resolve(root, "node_modules"))) {
  spawnSync("node", ["scripts/setup.mjs"], { cwd: root, stdio: "inherit" });
}

const child = spawn("pnpm", ["dev"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
child.on("exit", (code) => process.exit(code ?? 0));
