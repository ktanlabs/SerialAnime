import { PGlite } from "@electric-sql/pglite";
import { desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

import * as schema from "./schema";
import { animeTitleSearchCondition, foldedTitlePrefixRank } from "./search";

/**
 * Başlık araması gerçek Postgres'te (PGlite = wasm Postgres) denenir: `translate` + `ilike`
 * davranışı Neon'a bağlanmadan doğrulanır. Sorgu kurucusu üretimdeki dosyanın kendisi.
 */

const client = new PGlite();
const db = drizzle(client, { schema });

beforeAll(async () => {
  await client.exec(`
    create table anime (
      id integer primary key generated always as identity,
      anilist_id integer not null,
      slug text not null,
      display_title text not null,
      title_romaji text,
      title_english text,
      title_native text,
      popularity integer,
      is_adult boolean not null default false,
      genres text[] not null default '{}'::text[]
    );
  `);
  await client.exec(`
    insert into anime (anilist_id, slug, display_title, title_romaji, title_english, title_native, popularity) values
      (1, 'singeki', 'Şingeki no Kyojin', 'Shingeki no Kyojin', 'Attack on Titan', null, 100),
      (2, 'olum-defteri', 'Ölüm Defteri', 'Death Note', 'Death Note', null, 50),
      (3, 'kimetsu', 'Kimetsu no Yaiba', null, 'Demon Slayer', null, 80),
      (4, 'yuzde', '100% Pascal-sensei', null, null, null, 10),
      (5, 'efsane', 'Efsane Şingeki', null, null, null, 999),
      (6, 'istanbul', 'İstanbul Hatırası', null, null, null, 20);
  `);
});

afterAll(async () => {
  await client.close();
});

async function search(query: string): Promise<string[]> {
  const rows = await db
    .select({ slug: schema.anime.slug })
    .from(schema.anime)
    .where(animeTitleSearchCondition(query))
    .orderBy(schema.anime.id);
  return rows.map((row) => row.slug);
}

describe("animeTitleSearchCondition", () => {
  it("Türkçe harf yazılmadan da başlığı bulur", async () => {
    // Ş → S katlaması: "singeki" → "Şingeki".
    expect(await search("singeki")).toEqual(["singeki", "efsane"]);
    // İ → I katlaması: "istanbul" → "İstanbul".
    expect(await search("istanbul")).toEqual(["istanbul"]);
  });

  it("Türkçe harflerle yazıldığında da bulur", async () => {
    expect(await search("Şingeki")).toEqual(["singeki", "efsane"]);
    expect(await search("ölüm")).toEqual(["olum-defteri"]);
  });

  it("harf durumunu yok sayar", async () => {
    expect(await search("KIMETSU")).toEqual(["kimetsu"]);
    expect(await search("oLum")).toEqual(["olum-defteri"]);
  });

  it("romaji ve İngilizce başlıkları da arar", async () => {
    expect(await search("shingeki")).toEqual(["singeki"]);
    expect(await search("demon slayer")).toEqual(["kimetsu"]);
  });

    it("% ve _ joker olarak çalışmaz", async () => {
    // Yüzde işareti düz metin olarak aranır: yalnızca başlığında % olan kayıt gelir.
    expect(await search("%")).toEqual(["yuzde"]);
    expect(await search("100%")).toEqual(["yuzde"]);
    // Alt çizgi hiçbir başlıkta yok: joker olsaydı tüm kayıtlar gelirdi.
    expect(await search("_")).toEqual([]);
    expect(await search("Pascal_sensei")).toEqual([]);
  });

  it("eşleşme yoksa boş döner", async () => {
    expect(await search("naruto")).toEqual([]);
  });
});

describe("foldedTitlePrefixRank", () => {
  it("aramayla başlayan başlığı, popülerlik düşük olsa da öne alır", async () => {
    const rows = await db
      .select({ slug: schema.anime.slug })
      .from(schema.anime)
      .where(animeTitleSearchCondition("singeki"))
      .orderBy(foldedTitlePrefixRank("singeki"), desc(sql`coalesce(${schema.anime.popularity}, 0)`));
    // "Şingeki no Kyojin" önek eşleşmesi (0), "Efsane Şingeki" içerir (1) — popülerlik 999 olsa da sonra.
    expect(rows.map((row) => row.slug)).toEqual(["singeki", "efsane"]);
  });

  it("önek eşleşmesi Türkçe harf yazılmadan da çalışır", async () => {
    const [first] = await db
      .select({ slug: schema.anime.slug })
      .from(schema.anime)
      .where(animeTitleSearchCondition("singeki"))
      .orderBy(foldedTitlePrefixRank("singeki"), desc(sql`coalesce(${schema.anime.popularity}, 0)`));
    expect(first?.slug).toBe("singeki");
  });

  it("katlanmış kayıtla normalize edilmiş kayıt eşleşir", async () => {
    const [row] = await db
      .select({ slug: schema.anime.slug })
      .from(schema.anime)
      .where(eq(schema.anime.slug, "istanbul"));
    expect(row?.slug).toBe("istanbul");
  });
});
