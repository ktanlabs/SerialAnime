import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { AnimeStudio } from "@serialanime/shared";

/**
 * Katalog (Modül 2). Kaynak: AniList (birincil), Jikan (MAL yaş derecesi).
 * `id` dahili kimliktir; başka kaynaklar eklenirse yeni `*_id` sütunları/tablolar eklenir.
 * Arama için pg_trgm indeksleri `packages/db/sql/001_search.sql` ile ayrıca kurulur.
 */
export const anime = pgTable(
  "anime",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    anilistId: integer("anilist_id").notNull(),
    malId: integer("mal_id"),
    slug: text("slug").notNull(),

    displayTitle: text("display_title").notNull(),
    titleRomaji: text("title_romaji"),
    titleEnglish: text("title_english"),
    titleNative: text("title_native"),
    synopsis: text("synopsis"),
    /**
     * Türkçe özet. AniList yalnızca İngilizce özet verir; Türkçesi editör tarafından
     * `/moderasyon/icerik` panelinden girilir. Dolu ise sitede bu metin gösterilir.
     * Hidrasyon/senkron bu sütuna ASLA yazmaz (elle girilen çeviri korunur).
     */
    synopsisTr: text("synopsis_tr"),

    coverUrl: text("cover_url"),
    coverColor: text("cover_color"),
    bannerUrl: text("banner_url"),

    format: text("format"),
    status: text("status"),
    episodes: integer("episodes"),
    durationMin: integer("duration_min"),
    season: text("season"),
    seasonYear: integer("season_year"),
    startDate: text("start_date"), // "YYYY-AA-GG"
    endDate: text("end_date"),

    averageScore: integer("average_score"),
    popularity: integer("popularity"),
    trending: integer("trending"),

    genres: text("genres").array().notNull().default(sql`'{}'::text[]`),
    studios: jsonb("studios").$type<AnimeStudio[]>().notNull().default(sql`'[]'::jsonb`),

    // Yaş kısıtı: AniList `isAdult` VEYA MAL derecesi R+/Rx. Asla düşürülmez (yalnızca yükselir).
    isAdult: boolean("is_adult").notNull().default(false),
    malRatingCode: text("mal_rating_code"),
    malRatingCheckedAt: timestamp("mal_rating_checked_at", { withTimezone: true }),

    trailerSite: text("trailer_site"),
    trailerId: text("trailer_id"),

    nextEpisode: integer("next_episode"),
    nextAiringAt: timestamp("next_airing_at", { withTimezone: true }),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("anime_anilist_id_uq").on(table.anilistId),
    uniqueIndex("anime_slug_uq").on(table.slug),
    index("anime_trending_idx").on(table.trending),
    index("anime_popularity_idx").on(table.popularity),
    index("anime_season_idx").on(table.seasonYear, table.season),
    index("anime_genres_gin").using("gin", table.genres),
  ],
);

export const airingSchedule = pgTable(
  "airing_schedule",
  {
    /** AniList AiringSchedule kimliği. */
    id: integer("id").primaryKey(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episode: integer("episode").notNull(),
    airingAt: timestamp("airing_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("airing_at_idx").on(table.airingAt), index("airing_anime_idx").on(table.animeId)],
);

/** Senkron imleçleri ve kilit (ör. geriye dönük doldurma sayfası). */
export const syncState = pgTable("sync_state", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
