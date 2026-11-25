import "server-only";

import {
  and,
  animeTitleSearchCondition,
  animeTitleSimilarityCondition,
  animeTitleSimilarityScore,
  asc,
  db,
  desc,
  eq,
  foldedTitlePrefixRank,
  gte,
  lte,
  ne,
  or,
  schema,
  sql,
} from "@serialanime/db";
import {
  BROWSE_PAGE_SIZE,
  normalizeSearchQuery,
  canViewItem,
  contentFilterFor,
  type AiringEntry,
  type AnimeSeason,
  type BrowseFilters,
  type ContentViewer,
} from "@serialanime/shared";

/**
 * Katalog veri erişimi. 18+ filtresi (Modül 18) burada, HER sorguda tek noktadan uygulanır:
 * yetişkin olmayan izleyiciye `is_adult = false` koşulu eklenir. Arayüzde gizleme yeterli değildir.
 */

export interface AnimeCardData {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  format: string | null;
  episodes: number | null;
  seasonYear: number | null;
  averageScore: number | null;
  /** Yayın durumu (RELEASING, FINISHED…). Kart durum rozetini bundan kurar. */
  status?: string | null;
  /** İlk türler; kartın hover künyesinde gösterilir. Dar seçimlerde boş kalabilir. */
  genres?: string[];
  /** Önizleme kartı özet gösterir; Türkçe metin varsa o tercih edilir. */
  synopsis?: string | null;
  synopsisTr?: string | null;
}

const cardColumns = {
  id: schema.anime.id,
  slug: schema.anime.slug,
  title: schema.anime.displayTitle,
  coverUrl: schema.anime.coverUrl,
  coverColor: schema.anime.coverColor,
  format: schema.anime.format,
  episodes: schema.anime.episodes,
  seasonYear: schema.anime.seasonYear,
  averageScore: schema.anime.averageScore,
  status: schema.anime.status,
  genres: schema.anime.genres,
  synopsis: schema.anime.synopsis,
  synopsisTr: schema.anime.synopsisTr,
};

function adultCondition(viewer: ContentViewer | null) {
  return contentFilterFor(viewer).includeAdult ? undefined : eq(schema.anime.isAdult, false);
}

/** Safe Mode açıkken Ecchi türündeki başlıklar hiçbir liste/arama/doğrudan erişimde dönmez. */
function safeModeCondition(viewer: ContentViewer | null) {
  return contentFilterFor(viewer).excludeEcchi
    ? sql`not (${schema.anime.genres} @> ARRAY['Ecchi']::text[])`
    : undefined;
}

function visibilityCondition(viewer: ContentViewer | null) {
  return and(adultCondition(viewer), safeModeCondition(viewer));
}

/**
 * "Türlere göre keşfet" rafı için tek satırda gerçek sayı ve temsilci kapak.
 *
 * Sayı, katalogdaki kayıt sayısıdır — uydurma bir "popülerlik" değil. Kapak, o türdeki
 * en popüler yapımdan gelir; böylece kutu boş bir renk bloğu değil, gerçek bir afiş olur.
 * 18+ ve Safe Mode koşulları bütün katalog sorgularıyla aynı yerden uygulanır.
 */
export interface GenreShelfData {
  genre: string;
  count: number;
  coverUrl: string | null;
  coverColor: string | null;
}

export async function listGenreShelves(
  viewer: ContentViewer | null,
  limit = 10,
): Promise<GenreShelfData[]> {
  const filter = contentFilterFor(viewer);
  const result = await db.execute<{
    genre: string;
    count: number | string;
    cover_url: string | null;
    cover_color: string | null;
  }>(sql`
    select genre,
           count(*)::int as count,
           (array_agg(a.cover_url order by a.popularity desc nulls last))[1] as cover_url,
           (array_agg(a.cover_color order by a.popularity desc nulls last))[1] as cover_color
    from anime a
    cross join lateral unnest(a.genres) as genre
    where genre <> 'Hentai'
      ${filter.includeAdult ? sql`` : sql`and a.is_adult = false`}
      ${filter.excludeEcchi ? sql`and genre <> 'Ecchi'` : sql``}
    group by genre
    order by count(*) desc, genre asc
    limit ${limit}
  `);

  return result.rows.map((row) => ({
    genre: row.genre,
    count: Number(row.count),
    coverUrl: row.cover_url,
    coverColor: row.cover_color,
  }));
}

/** Ana sayfa vitrini için kart verisinin yanında özet, banner ve türleri de taşır. */
export interface SpotlightData extends AnimeCardData {
  bannerUrl: string | null;
  synopsis: string | null;
  genres: string[];
  status: string | null;
  durationMin: number | null;
}

export async function listSpotlight(viewer: ContentViewer | null, limit = 3): Promise<SpotlightData[]> {
  return db
    .select({
      ...cardColumns,
      bannerUrl: schema.anime.bannerUrl,
      synopsis: schema.anime.synopsis,
      genres: schema.anime.genres,
      status: schema.anime.status,
      durationMin: schema.anime.durationMin,
    })
    .from(schema.anime)
    .where(and(visibilityCondition(viewer), sql`${schema.anime.trending} is not null`))
    .orderBy(desc(schema.anime.trending), desc(schema.anime.popularity))
    .limit(limit);
}

/** Kataloğa en son eklenenler (ana sayfa "Yeni eklenenler" rafı). */
export async function listNewest(viewer: ContentViewer | null, limit = 12): Promise<AnimeCardData[]> {
  return db
    .select(cardColumns)
    .from(schema.anime)
    .where(visibilityCondition(viewer))
    .orderBy(desc(schema.anime.createdAt), desc(schema.anime.id))
    .limit(limit);
}

/**
 * "En çok izlenen": kütüphaneye ekleyen tekil kullanıcı sayısına göre sıralanır.
 * Popülerlik yalnızca eşitlik bozucudur; veri tamamen gerçek kullanıcı kayıtlarından gelir.
 */
export async function listMostWatched(viewer: ContentViewer | null, limit = 12): Promise<AnimeCardData[]> {
  const watchers = sql<number>`count(distinct ${schema.libraryEntry.userId})`;
  return db
    .select(cardColumns)
    .from(schema.anime)
    .innerJoin(schema.libraryEntry, eq(schema.libraryEntry.animeId, schema.anime.id))
    .where(visibilityCondition(viewer))
    .groupBy(schema.anime.id)
    .orderBy(desc(watchers), desc(sql`coalesce(${schema.anime.popularity}, 0)`))
    .limit(limit);
}

/** "En yüksek puanlı": 70/100 altındaki kayıtlar listeye girmez (puanı olmayanlar da dışarıda kalır). */
export async function listTopRated(viewer: ContentViewer | null, limit = 12): Promise<AnimeCardData[]> {
  return db
    .select(cardColumns)
    .from(schema.anime)
    .where(and(visibilityCondition(viewer), sql`coalesce(${schema.anime.averageScore}, 0) >= 70`))
    .orderBy(desc(sql`coalesce(${schema.anime.averageScore}, 0)`), desc(sql`coalesce(${schema.anime.popularity}, 0)`))
    .limit(limit);
}

/**
 * "Benzer animeler": tür kesişimi, sonra topluluk puanı ve popülerlik.
 * Hentai benzerlik hesabına girmez; 18+ ve Safe Mode koşulları diğer sorgularla aynıdır.
 */
export async function listSimilar(
  viewer: ContentViewer | null,
  target: { id: number; genres: readonly string[] },
  limit = 12,
): Promise<AnimeCardData[]> {
  const genres = [...new Set(target.genres.filter((genre) => genre !== "Hentai"))].slice(0, 6);
  if (genres.length === 0) return [];

  const matches = genres.map((genre) => sql`${schema.anime.genres} @> ARRAY[${genre}]::text[]`);
  const overlapScore = sql.join(
    matches.map((match) => sql`case when ${match} then 1 else 0 end`),
    sql` + `,
  );

  return db
    .select(cardColumns)
    .from(schema.anime)
    .where(and(visibilityCondition(viewer), ne(schema.anime.id, target.id), or(...matches)))
    .orderBy(
      desc(overlapScore),
      desc(sql`coalesce(${schema.anime.averageScore}, 0)`),
      desc(sql`coalesce(${schema.anime.popularity}, 0)`),
    )
    .limit(limit);
}

/** Ana sayfa "Son eklenen bölümler" rafı: yayın takviminden geçmişe dönük en yeni bölümler. */
export interface RecentEpisodeData {
  animeId: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  episode: number;
  /** ISO 8601; biçimlendirme istemcide yapılır (saat dilimi farkı olmasın). */
  airedAt: string;
}

/**
 * Son yayınlanan bölümler. Aynı anime birden fazla bölümle rafı doldurmasın diye
 * anime başına yalnızca en yeni bölüm tutulur.
 */
export async function listRecentEpisodes(
  viewer: ContentViewer | null,
  limit = 12,
): Promise<RecentEpisodeData[]> {
  const rows = await db
    .select({
      animeId: schema.anime.id,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
      coverColor: schema.anime.coverColor,
      episode: schema.airingSchedule.episode,
      airedAt: schema.airingSchedule.airingAt,
    })
    .from(schema.airingSchedule)
    .innerJoin(schema.anime, eq(schema.airingSchedule.animeId, schema.anime.id))
    .where(and(lte(schema.airingSchedule.airingAt, new Date()), visibilityCondition(viewer)))
    .orderBy(desc(schema.airingSchedule.airingAt))
    .limit(limit * 4);

  const seen = new Set<number>();
  const items: RecentEpisodeData[] = [];
  for (const row of rows) {
    if (seen.has(row.animeId)) continue;
    seen.add(row.animeId);
    items.push({ ...row, airedAt: row.airedAt.toISOString() });
    if (items.length === limit) break;
  }
  return items;
}

export async function listTrending(viewer: ContentViewer | null, limit = 12): Promise<AnimeCardData[]> {
  return db
    .select(cardColumns)
    .from(schema.anime)
    .where(and(visibilityCondition(viewer), sql`${schema.anime.trending} is not null`))
    .orderBy(desc(schema.anime.trending), desc(schema.anime.popularity))
    .limit(limit);
}

export async function listSeason(
  viewer: ContentViewer | null,
  target: { season: AnimeSeason; year: number },
  limit = 12,
): Promise<AnimeCardData[]> {
  return db
    .select(cardColumns)
    .from(schema.anime)
    .where(
      and(visibilityCondition(viewer), eq(schema.anime.season, target.season), eq(schema.anime.seasonYear, target.year)),
    )
    .orderBy(desc(schema.anime.popularity))
    .limit(limit);
}

export async function listAiringBetween(
  viewer: ContentViewer | null,
  from: Date,
  to: Date,
  limit = 300,
): Promise<AiringEntry[]> {
  const rows = await db
    .select({
      episode: schema.airingSchedule.episode,
      airingAt: schema.airingSchedule.airingAt,
      animeId: schema.anime.id,
      slug: schema.anime.slug,
      title: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
    })
    .from(schema.airingSchedule)
    .innerJoin(schema.anime, eq(schema.airingSchedule.animeId, schema.anime.id))
    .where(and(gte(schema.airingSchedule.airingAt, from), lte(schema.airingSchedule.airingAt, to), visibilityCondition(viewer)))
    .orderBy(asc(schema.airingSchedule.airingAt))
    .limit(limit);

  return rows.map((row) => ({ ...row, airingAt: row.airingAt.toISOString() }));
}

/**
 * Süzgeçli liste (/anime). Süzgeç değerleri `parseBrowseFilters` ile izin listesinden geçmiştir; 18+ koşulu
 * (`adultCondition`) her zaman uygulanır. Bir fazla satır çekilip `hasMore` buna göre hesaplanır (COUNT yok).
 */
export async function browseAnime(
  viewer: ContentViewer | null,
  filters: BrowseFilters,
  pageSize = BROWSE_PAGE_SIZE,
): Promise<{ items: AnimeCardData[]; hasMore: boolean }> {
  const popularity = desc(sql`coalesce(${schema.anime.popularity}, 0)`);
  const order =
    filters.sort === "score"
      ? [desc(sql`coalesce(${schema.anime.averageScore}, 0)`), popularity]
      : filters.sort === "newest"
        ? [desc(sql`coalesce(${schema.anime.seasonYear}, 0)`), popularity]
        : [popularity];

  const rows = await db
    .select(cardColumns)
    .from(schema.anime)
    .where(
      and(
        visibilityCondition(viewer),
        // Başlık araması: kütüphane ve genel arama ile aynı katlanmış kural.
        filters.q ? animeTitleSearchCondition(filters.q) : undefined,
        filters.genre ? sql`${schema.anime.genres} @> ARRAY[${filters.genre}]::text[]` : undefined,
        filters.season ? eq(schema.anime.season, filters.season) : undefined,
        filters.year ? eq(schema.anime.seasonYear, filters.year) : undefined,
        filters.format ? eq(schema.anime.format, filters.format) : undefined,
      ),
    )
    .orderBy(...order, asc(schema.anime.id))
    .limit(pageSize + 1)
    .offset((filters.page - 1) * pageSize);

  return { items: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}

/** Tekil kayıt: 18+ kararını çağıran verir (`canViewItem`), çünkü kısıtlı sayfa özel bir arayüz gösterir. */
export async function findAnimeByAnilistId(anilistId: number) {
  const [row] = await db.select().from(schema.anime).where(eq(schema.anime.anilistId, anilistId)).limit(1);
  return row ?? null;
}

export type AnimeDetail = NonNullable<Awaited<ReturnType<typeof findAnimeByAnilistId>>>;

export async function searchAnime(
  viewer: ContentViewer | null,
  rawQuery: string,
  limit = 20,
): Promise<AnimeCardData[]> {
  const query = normalizeSearchQuery(rawQuery);
  if (query.length < 2) return [];

  const exact = await db
    .select(cardColumns)
    .from(schema.anime)
    .where(and(visibilityCondition(viewer), animeTitleSearchCondition(query)))
    .orderBy(
      // Başlığı aranan metinle BAŞLAYANLAR önce, sonra popülerlik. İki taraf da katlanmış:
      // "singeki" yazan "Şingeki"yi de öne alır.
      foldedTitlePrefixRank(query),
      desc(sql`coalesce(${schema.anime.popularity}, 0)`),
    )
    .limit(limit);

  if (exact.length > 0) return exact;

  /*
   * Hiç sonuç yoksa yazım hatası olabilir: trigram benzerliğiyle en yakın başlıklar döner
   * ("shingeky" → "Shingeki no Kyojin"). Yalnızca boş sonuçta devreye girer; doğru yazılmış
   * sorguların listesini benzer başlıklarla kirletmez. pg_trgm yoksa sessizce boş döner.
   */
  return db
    .select(cardColumns)
    .from(schema.anime)
    .where(and(visibilityCondition(viewer), animeTitleSimilarityCondition(query)))
    .orderBy(
      desc(animeTitleSimilarityScore(query)),
      desc(sql`coalesce(${schema.anime.popularity}, 0)`),
    )
    .limit(limit)
    .catch(() => []);
}

/** Site haritası: yalnızca 18+ olmayan kayıtlar. */
export async function listForSitemap(limit = 5000) {
  return db
    .select({ slug: schema.anime.slug, updatedAt: schema.anime.updatedAt })
    .from(schema.anime)
    .where(eq(schema.anime.isAdult, false))
    .orderBy(desc(schema.anime.popularity))
    .limit(limit);
}

/**
 * Etkileşim uç noktaları için: anime var VE bu izleyici görebiliyorsa döner.
 * 18+ olup yetkisiz izleyiciye "yok" gibi davranılır (varlığı sızdırılmaz).
 */
export async function findViewableAnime(viewer: ContentViewer | null, id: number) {
  const [row] = await db
    .select({ id: schema.anime.id, isAdult: schema.anime.isAdult, episodes: schema.anime.episodes, genres: schema.anime.genres })
    .from(schema.anime)
    .where(eq(schema.anime.id, id))
    .limit(1);
  if (!row || !canViewItem(viewer, { isAdult: row.isAdult })) return null;
  if (contentFilterFor(viewer).excludeEcchi && row.genres.includes("Ecchi")) return null;
  return row;
}
