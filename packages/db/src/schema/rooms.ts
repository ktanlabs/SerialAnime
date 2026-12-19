import { boolean, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { anime } from "./catalog";

export const watchRoom = pgTable(
  "watch_rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    hostId: text("host_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    visibility: text("visibility").notNull().default("link"),
    passwordHash: text("password_hash"),
    maxMembers: integer("max_members").notNull().default(12),
    chatEnabled: boolean("chat_enabled").notNull().default(true),
    isPlaying: boolean("is_playing").notNull().default(false),
    positionSec: integer("position_sec").notNull().default(0),
    positionAt: timestamp("position_at", { withTimezone: true }).notNull().defaultNow(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("watch_rooms_code_idx").on(table.code),
    index("watch_rooms_active_idx").on(table.active, table.animeId),
  ],
);

export const watchRoomMember = pgTable(
  "watch_room_members",
  {
    roomId: uuid("room_id")
      .notNull()
      .references(() => watchRoom.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.roomId, table.userId] })],
);

export const watchRoomMessage = pgTable(
  "watch_room_messages",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => watchRoom.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("watch_room_messages_room_idx").on(table.roomId, table.id)],
);

export const episodeHeat = pgTable(
  "episode_heat",
  {
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    bucket: integer("bucket").notNull(),
    hits: integer("hits").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.animeId, table.episodeNumber, table.bucket] })],
);
