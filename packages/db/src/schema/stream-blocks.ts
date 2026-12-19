import { sql } from "drizzle-orm";
import { integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { anime } from "./catalog";
import { dmcaRequest } from "./legal";

export const streamBlock = pgTable(
  "stream_blocks",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number"),
    reason: text("reason").notNull(),
    dmcaRequestId: integer("dmca_request_id").references(() => dmcaRequest.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("stream_blocks_target_uq").on(table.animeId, sql`coalesce(${table.episodeNumber}, 0)`),
  ],
);
