#!/usr/bin/env node
/**
 * Veritabanı migration çalıştırıcısı — Vercel dağıtımı sırasında çalışır (bkz. scripts/vercel-build.mjs).
 * Codespaces'te çalıştırılması GEREKMEZ; orada yalnızca `pnpm db:generate` ile migration DOSYASI üretilir.
 *
 * Neon WebSocket havuzuyla (uygulamayla aynı sürücü) çalışır ve geçmişi ZAMAN DAMGASINA DEĞİL, her migration
 * dosyasının HASH'ine göre izler (drizzle'ın zaman damgası mantığı, eski akıştan kalan geçmişte migration'ı
 * yeniden çalıştırıp "relation already exists" hatası verebiliyordu):
 *  - Geçmişte hash'i olan migration atlanır.
 *  - Hash'i olmayan migration, bir işlemde (transaction) uygulanır ve geçmişe yazılır.
 *  - İSTİSNA — ilk migration (şemanın tamamı): veritabanında zaten (kısmen ya da tamamen) o tablolar varsa
 *    "zaten var" hataları atlanarak deyim deyim uygulanır; eksik olan tablo/kısıt/indeks tamamlanır, mevcutlara dokunulmaz.
 *
 * Ayrıca: migration için Neon'un "unpooled" adresi tercih edilir (DATABASE_URL_UNPOOLED / POSTGRES_URL_NON_POOLING),
 * `channel_binding` parametresi ayıklanır, uyuyan Neon hesaplaması için bağlantı birkaç kez denenir.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool, neonConfig } from "@neondatabase/serverless";

const folder = resolve(dirname(fileURLToPath(import.meta.url)), "../drizzle");
const URL_KEYS = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING", "NEON_DATABASE_URL_UNPOOLED", "DATABASE_URL", "POSTGRES_URL"];
/** "Zaten var" SQLSTATE kodları: tablo/indeks (42P07), kısıt/nesne (42710), sütun (42701), şema (42P06). */
const ALREADY_EXISTS = new Set(["42P07", "42710", "42701", "42P06"]);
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

function readMigrations() {
  const journal = JSON.parse(readFileSync(resolve(folder, "meta/_journal.json"), "utf8"));
  return journal.entries.map((entry) => {
    const sql = readFileSync(resolve(folder, `${entry.tag}.sql`), "utf8");
    return {
      tag: entry.tag,
      when: entry.when,
      hash: createHash("sha256").update(sql).digest("hex"), // drizzle ile aynı hesap: dosyanın tamamı
      statements: sql
        .split("--> statement-breakpoint")
        .map((statement) => statement.trim())
        .filter(Boolean),
      expectedTables: [...sql.matchAll(/CREATE TABLE "([^"]+)"/g)].map((match) => match[1]),
    };
  });
}

async function ensureHistoryTable(pool) {
  await pool.query("create schema if not exists drizzle");
  await pool.query(
    "create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
  );
}

const record = (client, migration) =>
  client.query("insert into drizzle.__drizzle_migrations (hash, created_at) values ($1, $2)", [migration.hash, migration.when]);

/** Normal yol: tüm deyimler + geçmiş kaydı tek işlemde; hata olursa hiçbir şey değişmez. */
async function applyStrict(pool, migration) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    for (const statement of migration.statements) await client.query(statement);
    await record(client, migration);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/** Şema zaten (kısmen) kurulu: "zaten var" hatalarını atlayarak eksikleri tamamlar. */
async function applyReconciling(pool, migration) {
  let skipped = 0;
  let applied = 0;
  for (const statement of migration.statements) {
    try {
      await pool.query(statement);
      applied++;
    } catch (error) {
      if (!ALREADY_EXISTS.has(error?.code)) throw error;
      skipped++;
    }
  }
  await record(pool, migration);
  log(`${migration.tag}: şema zaten kuruluydu — ${skipped} deyim atlandı, ${applied} eksik deyim tamamlandı.`);
}

async function countExistingTables(pool, names) {
  if (names.length === 0) return 0;
  const found = await pool.query(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = any($1)",
    [names],
  );
  return found.rows[0].n;
}

async function main() {
  const picked = pickUrl();
  if (!picked) {
    console.error(
      "[migrate] Veritabanı adresi bulunamadı. Vercel → Settings → Environment Variables ya da " +
        "Cloudflare → Worker → Settings → Build → Build variables and secrets bölümünde DATABASE_URL tanımlı olmalı.",
    );
    process.exit(1);
  }
  log(`Bağlantı: ${new URL(picked.url).host} (${picked.key})`);

  await useWebSocket();
  const pool = new Pool({ connectionString: picked.url, max: 2, connectionTimeoutMillis: 30000 });
  try {
    await connect(pool);
    await ensureHistoryTable(pool);

    const known = new Set((await pool.query("select hash from drizzle.__drizzle_migrations")).rows.map((row) => row.hash));
    const migrations = readMigrations();

    for (const [index, migration] of migrations.entries()) {
      if (known.has(migration.hash)) {
        log(`${migration.tag}: zaten uygulanmış, atlandı.`);
        continue;
      }
      const existing = index === 0 ? await countExistingTables(pool, migration.expectedTables) : 0;
      if (existing > 0) {
        await applyReconciling(pool, migration);
      } else {
        await applyStrict(pool, migration);
        log(`${migration.tag}: uygulandı.`);
      }
    }
    log("Tamam.");
  } finally {
    await pool.end().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`[migrate] BAŞARISIZ: ${error?.message ?? error}`);
  if (error?.code) console.error(`[migrate] SQLSTATE: ${error.code}`);
  if (error?.cause) console.error(`[migrate] neden: ${error.cause?.message ?? error.cause}`);
  process.exit(1);
});
