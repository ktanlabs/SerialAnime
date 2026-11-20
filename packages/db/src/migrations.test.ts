import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

/**
 * Migration'ların hepsi bellekteki Postgres'te (PGlite) sırayla uygulanır.
 *
 * Üretimde migration'lar dağıtım sırasında `pnpm db:migrate` ile uygulanıyor; burada amaç
 * Neon'a bağlanmadan "dosyalar bozuk değil, sıra tutarlı, şema oluşuyor" bilgisini görmek.
 * `pg_trgm` gibi uzantı izni gerektiren bloklar kendi içinde hata yutuyor (0001), bu yüzden
 * uzantısız Postgres yeterli.
 */

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "drizzle");
const files = readdirSync(MIGRATIONS_DIR)
  .filter((file) => file.endsWith(".sql"))
  .sort();

const client = new PGlite();

afterAll(async () => {
  await client.close();
});

describe("drizzle migration'ları", () => {
  it("en az bir migration var ve isimleri sıralı", () => {
    expect(files.length).toBeGreaterThan(10);
    expect([...files].sort()).toEqual(files);
  });

  it("hepsi hatasız uygulanır", async () => {
    const failures: string[] = [];
    for (const file of files) {
      try {
        await client.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
      } catch (cause) {
        failures.push(`${file}: ${(cause as Error).message.slice(0, 200)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("beklenen tablo ve sütunlar oluşur", async () => {
    const tables = await client.query<{ table_name: string }>(
      `select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
    );
    const names = tables.rows.map((row) => row.table_name);
    for (const expected of ["anime", "user", "library_entries", "watch_progress", "notifications", "custom_lists", "posts"]) {
      expect(names).toContain(expected);
    }

    // Oynatıcı/bildirim tercihleri ve arama katlaması bu sütunlara dayanıyor.
    const columns = await client.query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns where table_schema = 'public'`,
    );
    const has = (table: string, column: string) =>
      columns.rows.some((row) => row.table_name === table && row.column_name === column);
    expect(has("user", "autoplay_next_episode")).toBe(true);
    expect(has("user", "auto_skip_intro")).toBe(true);
    expect(has("anime", "title_native")).toBe(true);
    expect(has("anime", "display_title")).toBe(true);
  });
});
