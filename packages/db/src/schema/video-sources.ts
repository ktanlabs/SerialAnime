import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { anime } from "./catalog";

export const videoSource = pgTable(
  "video_sources",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    kind: text("kind").notNull(),
    url: text("url").notNull(),
    label: text("label").notNull().default("Ana kaynak"),
    licenseHolder: text("license_holder").notNull(),
    licenseProof: text("license_proof").notNull(),
    subtitles: jsonb("subtitles").$type<Array<{ lang: string; label: string; url: string }>>().notNull().default(sql`'[]'::jsonb`),
    introStartSec: integer("intro_start_sec"),
    introEndSec: integer("intro_end_sec"),
    outroStartSec: integer("outro_start_sec"),
    enabled: boolean("enabled").notNull().default(true),
    disabledReason: text("disabled_reason"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index("video_sources_episode_idx").on(table.animeId, table.episodeNumber)],
);
