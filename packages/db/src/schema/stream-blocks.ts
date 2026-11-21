import { sql } from "drizzle-orm";
import { integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { anime } from "./catalog";
import { dmcaRequest } from "./legal";

/**
 * Oynatma engeli (hak sahibi talebi).
 *
 * `video_sources` tablosunu oynatıcı okumuyor: akış `player_stream_cache`ten servis edilir.
 * Bu yüzden DMCA kabul edildiğinde oynatmayı gerçekten durduran kayıt BURADADIR.
 * `episode_number` boşsa engel animenin tüm bölümlerini kapsar.
 */
export const streamBlock = pgTable(
  "stream_blocks",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    /** null = animenin tüm bölümleri. */
    episodeNumber: integer("episode_number"),
    /** Örn. "DMCA talebi #12" — denetim izi ve yöneticiye açıklama. */
    reason: text("reason").notNull(),
    dmcaRequestId: integer("dmca_request_id").references(() => dmcaRequest.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Aynı hedef iki kez engellenmesin; null bölüm 0 sayılır (Postgres'te null'lar eşit değildir).
    uniqueIndex("stream_blocks_target_uq").on(
      table.animeId,
      sql`coalesce(${table.episodeNumber}, 0)`,
    ),
  ],
);
