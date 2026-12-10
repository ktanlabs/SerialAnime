#!/usr/bin/env node
/**
 * Yerel veritabanı sunucusu — Neon hesabı olmadan gerçek Postgres.
 *
 * `embedded-postgres` paketinin içindeki Postgres ikililerini `apps/web/.data/pg` klasöründe
 * başlatır (root gerekmez, Docker gerekmez). Uygulama standart `pg` sürücüsüyle bağlanır:
 *
 *   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres
 *
 * Kullanım:  node scripts/dev-db-server.mjs [klasör] [port]
 * Önce:     node scripts/dev-seed.mjs   (şemayı ve örnek veriyi kurar; sunucu açıkken de çalışır)
 */
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const databaseDir = resolve(process.argv[2] ?? resolve(root, "apps/web/.data/pg"));
const port = Number(process.argv[3] ?? process.env.DEV_DB_PORT ?? 5433);

const pg = new EmbeddedPostgres({
  databaseDir,
  user: "postgres",
  password: "postgres",
  port,
  persistent: true,
  onLog: (message) => console.log(`[db] ${message}`),
});

try {
  await pg.initialise();
  console.log(`[db] küme oluşturuldu: ${databaseDir}`);
} catch (error) {
  if (!/already|exists|EEXIST/i.test(String(error?.message ?? error))) throw error;
}

await pg.start();
console.log(`[db] hazır: postgres://postgres:postgres@127.0.0.1:${port}/postgres`);

// Süreç açık kalsın; embedded-postgres kapanışta Postgres'i kendisi durdurur.
await new Promise(() => {});
