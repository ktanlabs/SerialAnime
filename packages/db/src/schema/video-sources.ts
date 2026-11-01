import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { SubtitleInput } from "@serialanime/shared";
import { user } from "./auth";
import { anime } from "./catalog";

/**
 * Oynatılabilir video kaynakları (Modül 3). Bir satır, YALNIZCA hak sahibi (`licenseHolder`) ve hakkı belgeleyen
 * kayıt (`licenseProof`) ile eklenebilir; doğrulama `validateVideoSourceInput` içinde. Kaynak YOKSA bölüm
 * "henüz yok" gösterir (lisans durumu: null). Satırlar silinmez: kapatılır (`enabled = false`, `disabledReason`)
 * ve arşivde kalır; kapatılan kaynak otomatik geri açılmaz.
 */
export const videoSource = pgTable(
  "video_sources",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    /** file (MP4/WebM) | hls | youtube */
    kind: text("kind").notNull(),
    /** file/hls: https adresi; youtube: video kimliği. */
    url: text("url").notNull(),
    label: text("label").notNull().default("Ana kaynak"),
    licenseHolder: text("license_holder").notNull(),
    licenseProof: text("license_proof").notNull(),
    subtitles: jsonb("subtitles").$type<SubtitleInput[]>().notNull().default(sql`'[]'::jsonb`),
    introStartSec: integer("intro_start_sec"),
    introEndSec: integer("intro_end_sec"),
    outroStartSec: integer("outro_start_sec"),
    enabled: boolean("enabled").notNull().default(true),
    disabledReason: text("disabled_reason"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("video_sources_episode_idx").on(table.animeId, table.episodeNumber)],
);
