import { sql } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { anime } from "./catalog";

/** Çözücünün (Migurdex) döndürdüğü doğrudan oynatılabilir adres. */
export interface PlayerCachedSource {
  url: string;
  type: "hls" | "file";
  server: string | null;
  quality: string | null;
  /** Kaynak sunucunun beklediği Referer (bazı hoster'lar zorunlu tutuyor). */
  referer?: string | null;
}

/**
 * Oynatıcı akış önbelleği.
 *
 * Sağlayıcı adresleri imzalıdır ve saatler içinde ölür; bu yüzden sunucuda sürekli çalışan bir
 * köprü yerine GitHub Actions istek üzerine çözer ve sonucu buraya yazar. `expires_at` geçmişse
 * satır yok sayılır ve yeni çözümleme istenir.
 */
export const playerStreamCache = pgTable(
  "player_stream_cache",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    /** Çözümlemeyi yapan sağlayıcı (animecix, aniworld...). */
    provider: text("provider").notNull(),
    sources: jsonb("sources").$type<PlayerCachedSource[]>().notNull().default(sql`'[]'::jsonb`),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [uniqueIndex("player_stream_cache_episode_idx").on(table.animeId, table.episodeNumber)],
);
