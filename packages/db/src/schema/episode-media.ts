import { index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { anime } from "./catalog";

/**
 * Bölüm bazlı görsel ve metin bilgisi.
 *
 * Katalog (AniList) yalnızca anime düzeyinde kapak verir; bölümlerin kendi kapağı yoktur.
 * TMDB'den çekilen bölüm görselleri (still) ve Türkçe bölüm adı/açıklaması burada önbelleğe
 * alınır. Böylece detay sayfası her açılışta TMDB'ye gitmez, TMDB geçici olarak kapalı olsa
 * bile son bilinen görseller gösterilir.
 *
 * `fetchedAt` tazelik sınırıdır: süresi dolan kayıt yeniden çekilir, çekim başarısız olursa
 * mevcut satır korunur (veri kaybı yok).
 */
export const episodeMedia = pgTable(
  "episode_media",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episode: integer("episode").notNull(),

    /** TMDB `still_path` → tam görsel adresi. Yoksa bölüm kartı anime kapağına düşer. */
    stillUrl: text("still_url"),
    /** Türkçe bölüm adı (TMDB tr-TR). */
    title: text("title"),
    /** Türkçe bölüm özeti (TMDB tr-TR). */
    overview: text("overview"),

    tmdbId: integer("tmdb_id"),
    seasonNumber: integer("season_number"),
    language: text("language").notNull().default("tr-TR"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("episode_media_anime_episode_uq").on(table.animeId, table.episode),
    index("episode_media_anime_idx").on(table.animeId),
  ],
);
