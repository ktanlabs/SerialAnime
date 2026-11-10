#!/usr/bin/env node
/**
 * Arşiv veritabanından (SerialAnimeArsiv.db) YALNIZCA katalog künyesini çıkarıp `apps/web/data/catalog-seed.json`
 * dosyasına yazar. Video bağlantı tabloları (link, ta_*) okunmaz ve dosyaya girmez.
 *
 * Kullanım:  node scripts/build-catalog-seed.mjs /yol/SerialAnimeArsiv.db
 * Gereksinim: Node 22+ (yerleşik `node:sqlite`).
 */
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) {
  console.error("Kullanım: node scripts/build-catalog-seed.mjs /yol/SerialAnimeArsiv.db");
  process.exit(1);
}

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../apps/web/data/catalog-seed.json");
const db = new DatabaseSync(source, { readOnly: true });

const rows = db
  .prepare(
    `select a.id, a.baslik, m.anilist_id, m.mal_id, m.english_title, m.native_title, m.format,
            coalesce(m.episodes, a.bolum_sayisi) as episodes, m.duration, m.status, m.season, m.year, m.score,
            m.genres_json, m.confidence
       from anime a join anime_meta m on m.anime_id = a.id
      order by a.id`,
  )
  .all();

const seed = rows.map((r) => ({
  id: r.id,
  title: r.baslik,
  anilistId: r.anilist_id ?? null,
  malId: r.mal_id ?? null,
  englishTitle: r.english_title || null,
  nativeTitle: r.native_title || null,
  format: r.format || null,
  episodes: r.episodes ?? null,
  durationMin: r.duration ?? null,
  status: r.status || null,
  season: r.season || null,
  year: r.year ?? null,
  score: r.score ?? null,
  tags: r.genres_json ? JSON.parse(r.genres_json) : [],
  confidence: r.confidence || null,
}));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(seed));
console.log(`${seed.length} satır yazıldı → ${out}`);
