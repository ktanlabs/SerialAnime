import "server-only";

import { and, db, desc, eq, ilike, or, schema, sql } from "@serialanime/db";

/**
 * Yönetim araması: katalogdaki TÜM kayıtlar (18+ dâhil) aranır.
 *
 * Halka açık `searchAnime` görünürlük süzgeci uygular; yöneticinin kaynak taraması için
 * 18+ kaydı da bulabilmesi gerekir. Bu yüzden ayrı ve dar bir sorgu kullanılır — yalnızca
 * `catalog.edit` izniyle açılan uç noktadan çağrılır.
 */
export interface AdminAnimeHit {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  episodes: number | null;
  format: string | null;
  seasonYear: number | null;
  isAdult: boolean;
}

/** ILIKE joker karakterlerini kaçışlar: kullanıcı `%` yazsa da düz metin aranır. */
function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, "\\$&");
}

export function normalizeAdminQuery(input: string): string {
  return input.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, 80);
}

const HIT_COLUMNS = {
  id: schema.anime.id,
  slug: schema.anime.slug,
  title: schema.anime.displayTitle,
  coverUrl: schema.anime.coverUrl,
  coverColor: schema.anime.coverColor,
  episodes: schema.anime.episodes,
  format: schema.anime.format,
  seasonYear: schema.anime.seasonYear,
  isAdult: schema.anime.isAdult,
};

/**
 * Başlıkla arama. Tek karakterde de çalışır (yönetici \"21\" gibi kimlikleri hızlı bulabilsin),
 * ancak sonuçlar başlığı aranan metinle başlayanlar önce gelecek şekilde sıralanır.
 */
export async function searchAnimeForAdmin(rawQuery: string, limit = 15): Promise<AdminAnimeHit[]> {
  const query = normalizeAdminQuery(rawQuery);
  if (query.length === 0) return [];

  const contains = `%${escapeLike(query)}%`;
  const prefix = `${escapeLike(query.toLowerCase())}%`;

  return db
    .select(HIT_COLUMNS)
    .from(schema.anime)
    .where(
      or(
        ilike(schema.anime.displayTitle, contains),
        ilike(schema.anime.titleRomaji, contains),
        ilike(schema.anime.titleEnglish, contains),
        ilike(schema.anime.titleNative, contains),
        sql`cast(${schema.anime.id} as text) = ${query}`,
        sql`cast(${schema.anime.anilistId} as text) = ${query}`,
      ),
    )
    .orderBy(
      sql`case when cast(${schema.anime.id} as text) = ${query} then 0 when lower(${schema.anime.displayTitle}) like ${prefix} then 1 else 2 end`,
      desc(sql`coalesce(${schema.anime.popularity}, 0)`),
    )
    .limit(Math.min(Math.max(limit, 1), 30));
}

/** Seçilen kaydın tarama panelinde gösterilecek künyesi. */
export async function getAdminAnime(id: number): Promise<AdminAnimeHit | null> {
  const [row] = await db.select(HIT_COLUMNS).from(schema.anime).where(eq(schema.anime.id, id)).limit(1);
  return row ?? null;
}
