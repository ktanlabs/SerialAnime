#!/usr/bin/env node
/**
 * Veritabanı migration çalıştırıcısı — Vercel dağıtımı sırasında çalışır (bkz. scripts/vercel-build.mjs).
 * Codespaces'te çalıştırılması GEREKMEZ; orada yalnızca `pnpm db:generate` ile migration DOSYASI üretilir.
 *
 * drizzle-kit yerine uygulamayla AYNI sürücüyü (Neon WebSocket havuzu) kullanır ve en sık hata nedenlerini giderir:
 *  - Bağlantı adresi: migration için Neon'un "unpooled" (doğrudan) adresi tercih edilir; Vercel'in Neon entegrasyonu
 *    bunu DATABASE_URL_UNPOOLED / POSTGRES_URL_NON_POOLING olarak ekler. Yoksa DATABASE_URL kullanılır.
 *  - `channel_binding=require` parametresi ayıklanır (bazı istemcilerde "channel binding" hatası verir).
 *  - Uyuyan Neon hesaplaması (cold start) için bağlantı birkaç kez denenir.
 *  - Tablolar var ama migration geçmişi yoksa (db:push ile kurulmuş / eski akıştan kalma) ilk migration "uygulanmış"
 *    sayılır; böylece "relation already exists" hatası olmaz. Yarım kurulumda net bir hata verir.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

const folder = resolve(dirname(fileURLToPath(import.meta.url)), "../drizzle");
const URL_KEYS = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "NEON_DATABASE_URL_UNPOOLED", "DATABASE_URL", "POSTGRES_URL"];
const log = (message) => console.log(`[migrate] ${message}`);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function pickUrl() {
  for (const key of URL_KEYS) {
    const value = process.env[key]?.trim();
    if (value) return { key, url: cleanUrl(value) };
  }
  return null;
}

function cleanUrl(raw) {
  try {
    const parsed = new URL(raw);
    parsed.searchParams.delete("channel_binding");
    return parsed.toString();
  } catch {
    return raw;
  }
}

async function useWebSocket() {
  if (typeof WebSocket !== "undefined") {
    neonConfig.webSocketConstructor = WebSocket; // Node 22+ yerleşik
    return;
  }
  try {
    const { default: ws } = await import("ws");
    neonConfig.webSocketConstructor = ws;
  } catch {
    throw new Error("Bu Node sürümünde WebSocket yok. Node 22 veya üstünü kullanın (.nvmrc).");
  }
}

async function connect(pool) {
  let last;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await pool.query("select 1");
      return;
    } catch (error) {
      last = error;
      log(`Bağlantı denemesi ${attempt}/4 başarısız: ${error.message}`);
      if (attempt < 4) await sleep(attempt * 3000);
    }
  }
  throw last;
}

/** Tablolar var ama geçmiş boşsa ilk migration'ı "uygulanmış" işaretler. */
async function baselineIfNeeded(pool) {
  const journal = JSON.parse(readFileSync(resolve(folder, "meta/_journal.json"), "utf8"));
  const first = journal.entries[0];
  if (!first) return;

  const historyTable = await pool.query("select to_regclass('drizzle.__drizzle_migrations') as t");
  let applied = 0;
  if (historyTable.rows[0].t) {
    applied = Number((await pool.query("select count(*)::int as n from drizzle.__drizzle_migrations")).rows[0].n);
  }
  if (applied > 0) return;

  const firstSql = readFileSync(resolve(folder, `${first.tag}.sql`), "utf8");
  const expected = [...firstSql.matchAll(/CREATE TABLE "([^"]+)"/g)].map((match) => match[1]);
  const found = await pool.query(
    "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1)",
    [expected],
  );
  if (found.rows.length === 0) return; // temiz veritabanı: normal akış

  if (found.rows.length < expected.length) {
    const have = new Set(found.rows.map((row) => row.table_name));
    const missing = expected.filter((name) => !have.has(name));
    throw new Error(
      `Veritabanında ${found.rows.length}/${expected.length} tablo var ve migration geçmişi yok (yarım kurulum). ` +
        `Eksik: ${missing.slice(0, 8).join(", ")}. Neon panelinde eksik tabloları silip (ya da boş bir branch açıp) yeniden dağıtın.`,
    );
  }

  log("Tablolar zaten var ama migration geçmişi yok: ilk migration uygulanmış olarak işaretleniyor.");
  await pool.query("create schema if not exists drizzle");
  await pool.query(
    "create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
  );
  const hash = createHash("sha256").update(firstSql).digest("hex");
  await pool.query("insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)", [hash, first.when]);
}

async function main() {
  const picked = pickUrl();
  if (!picked) {
    console.error(
      "[migrate] Veritabanı adresi bulunamadı. Vercel → Settings → Environment Variables bölümünde DATABASE_URL tanımlı olmalı " +
        "(Production ortamı için işaretli).",
    );
    process.exit(1);
  }
  log(`Bağlantı: ${new URL(picked.url).host} (${picked.key})`);

  await useWebSocket();
  const pool = new Pool({ connectionString: picked.url, max: 1, connectionTimeoutMillis: 30000 });
  try {
    await connect(pool);
    await baselineIfNeeded(pool);
    await migrate(drizzle(pool), { migrationsFolder: folder });
    const done = await pool.query("select count(*)::int as n from drizzle.__drizzle_migrations");
    log(`Tamam. Uygulanmış migration sayısı: ${done.rows[0].n}.`);
  } finally {
    await pool.end().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`[migrate] BAŞARISIZ: ${error?.message ?? error}`);
  if (error?.cause) console.error(`[migrate] neden: ${error.cause?.message ?? error.cause}`);
  process.exit(1);
});
