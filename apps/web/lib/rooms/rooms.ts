import "server-only";

import { createHmac, randomInt } from "node:crypto";
import { and, asc, count, db, eq, gt, lt, schema } from "@serialanime/db";

/**
 * Birlikte izleme odaları — sunucu yardımcıları.
 *
 * Oda durumu ve sohbet veritabanında tutulur; istemci kısa aralıklarla yoklar. Böylece ayrı bir
 * WebSocket servisi gerekmez ve oda her örnekte (serverless dâhil) aynı veriyi görür.
 */

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_MESSAGE_MAX = 240;
export const ROOM_MINUTES_TTL = 6 * 60;
const MEMBER_ONLINE_MS = 15_000;

export type RoomVisibility = "public" | "link" | "private";

export function roomSecret(): string {
  return (
    process.env.PLAYER_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    "serialanime-room-fallback"
  );
}

/** Şifre düz metin tutulmaz; sunucu sırrıyla HMAC hesaplanır. */
export function hashRoomPassword(password: string): string {
  return createHmac("sha256", roomSecret()).update(`oda:${password}`).digest("hex");
}

export function verifyRoomPassword(password: string, stored: string | null): boolean {
  if (!stored) return true;
  return hashRoomPassword(password) === stored;
}

/** Karıştırmayan 6 haneli kod (0/O, 1/I yok). */
export function newRoomCode(): string {
  let code = "";
  for (let index = 0; index < 6; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length >= 4 && code.length <= 10 ? code : null;
}

export function parseVisibility(value: unknown): RoomVisibility {
  return value === "public" || value === "private" ? value : "link";
}

export function clampMembers(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return 12;
  return Math.min(Math.max(Math.round(number), 2), 50);
}

export type RoomRow = typeof schema.watchRoom.$inferSelect;

export async function reconcileRoom(room: RoomRow): Promise<RoomRow> {
  const now = Date.now();
  const staleMemberCutoff = new Date(now - 5 * 60_000);
  const hostCutoff = now - 60_000;

  // Uzun süredir yoklama yapmayan üyeler temizlenir; böylece "kimse yokken açık" oda kalmaz.
  await db
    .delete(schema.watchRoomMember)
    .where(
      and(
        eq(schema.watchRoomMember.roomId, room.id),
        lt(schema.watchRoomMember.lastSeenAt, staleMemberCutoff),
      ),
    )
    .catch(() => undefined);

  const members = await db
    .select({
      userId: schema.watchRoomMember.userId,
      joinedAt: schema.watchRoomMember.joinedAt,
      lastSeenAt: schema.watchRoomMember.lastSeenAt,
    })
    .from(schema.watchRoomMember)
    .where(eq(schema.watchRoomMember.roomId, room.id))
    .orderBy(asc(schema.watchRoomMember.joinedAt))
    .catch(() => []);

  if (members.length === 0) {
    await db.update(schema.watchRoom).set({ active: false, updatedAt: new Date() }).where(eq(schema.watchRoom.id, room.id)).catch(() => undefined);
    room.active = false;
    return room;
  }

  const host = members.find((member) => member.userId === room.hostId);
  const hostOnline = Boolean(host && host.lastSeenAt.getTime() >= hostCutoff);
  if (!hostOnline) {
    const candidate = members.find((member) => member.lastSeenAt.getTime() >= hostCutoff) ?? members[0]!;
    await db
      .update(schema.watchRoom)
      .set({ hostId: candidate.userId, updatedAt: new Date() })
      .where(eq(schema.watchRoom.id, room.id))
      .catch(() => undefined);
    room.hostId = candidate.userId;
  }

  return room;
}

export async function findRoom(code: string): Promise<RoomRow | null> {
  const rows = await db
    .select()
    .from(schema.watchRoom)
    .where(and(eq(schema.watchRoom.code, code), eq(schema.watchRoom.active, true)))
    .limit(1)
    .catch(() => []);
  return rows[0] ?? null;
}

export async function isMember(roomId: string, userId: string): Promise<boolean> {
  const rows = await db
    .select({ userId: schema.watchRoomMember.userId })
    .from(schema.watchRoomMember)
    .where(and(eq(schema.watchRoomMember.roomId, roomId), eq(schema.watchRoomMember.userId, userId)))
    .limit(1)
    .catch(() => []);
  return rows.length > 0;
}

export async function memberCount(roomId: string): Promise<number> {
  const rows = await db
    .select({ value: count() })
    .from(schema.watchRoomMember)
    .where(eq(schema.watchRoomMember.roomId, roomId))
    .catch(() => []);
  return Number(rows[0]?.value ?? 0);
}

export async function addMember(roomId: string, userId: string): Promise<void> {
  const now = new Date();
  await db
    .insert(schema.watchRoomMember)
    .values({ roomId, userId, joinedAt: now, lastSeenAt: now })
    .onConflictDoUpdate({
      target: [schema.watchRoomMember.roomId, schema.watchRoomMember.userId],
      set: { lastSeenAt: now },
    });
}

export interface RoomStatePayload {
  room: {
    code: string;
    animeId: number;
    animeTitle: string | null;
    episodeNumber: number;
    visibility: RoomVisibility;
    hasPassword: boolean;
    maxMembers: number;
    chatEnabled: boolean;
    isPlaying: boolean;
    positionSec: number;
    positionAt: string;
    hostId: string;
    active: boolean;
  };
  self: { isHost: boolean };
  members: { id: string; name: string; username: string | null; image: string | null; isHost: boolean; online: boolean }[];
  messages: { id: number; userId: string; name: string; username: string | null; image: string | null; body: string; createdAt: string }[];
  serverNow: string;
}

/** Oda durumunu istemciye hazır biçimde döndürür. `since` yalnızca yeni mesajları getirir. */
export async function loadRoomState(
  room: RoomRow,
  viewerId: string,
  since: number,
): Promise<RoomStatePayload> {
  const [animeRows, memberRows, messageRows] = await Promise.all([
    db
      .select({ displayTitle: schema.anime.displayTitle })
      .from(schema.anime)
      .where(eq(schema.anime.id, room.animeId))
      .limit(1)
      .catch(() => []),
    db
      .select({
        id: schema.watchRoomMember.userId,
        name: schema.user.name,
        username: schema.user.username,
        image: schema.user.image,
        lastSeenAt: schema.watchRoomMember.lastSeenAt,
      })
      .from(schema.watchRoomMember)
      .innerJoin(schema.user, eq(schema.user.id, schema.watchRoomMember.userId))
      .where(eq(schema.watchRoomMember.roomId, room.id))
      .orderBy(asc(schema.watchRoomMember.joinedAt))
      .catch(() => []),
    db
      .select({
        id: schema.watchRoomMessage.id,
        userId: schema.watchRoomMessage.userId,
        name: schema.user.name,
        username: schema.user.username,
        image: schema.user.image,
        body: schema.watchRoomMessage.body,
        createdAt: schema.watchRoomMessage.createdAt,
      })
      .from(schema.watchRoomMessage)
      .innerJoin(schema.user, eq(schema.user.id, schema.watchRoomMessage.userId))
      .where(
        and(
          eq(schema.watchRoomMessage.roomId, room.id),
          since > 0 ? gt(schema.watchRoomMessage.id, since) : undefined,
        ),
      )
      .orderBy(asc(schema.watchRoomMessage.id))
      .limit(since > 0 ? 50 : 40)
      .catch(() => []),
  ]);

  const cutoff = Date.now() - MEMBER_ONLINE_MS;
  return {
    room: {
      code: room.code,
      animeId: room.animeId,
      animeTitle: animeRows[0]?.displayTitle ?? null,
      episodeNumber: room.episodeNumber,
      visibility: parseVisibility(room.visibility),
      hasPassword: Boolean(room.passwordHash),
      maxMembers: room.maxMembers,
      chatEnabled: room.chatEnabled,
      isPlaying: room.isPlaying,
      positionSec: room.positionSec,
      positionAt: room.positionAt.toISOString(),
      hostId: room.hostId,
      active: room.active,
    },
    self: { isHost: room.hostId === viewerId },
    members: memberRows.map((member) => ({
      id: member.id,
      name: member.name,
      username: member.username,
      image: member.image,
      isHost: member.id === room.hostId,
      online: member.lastSeenAt.getTime() >= cutoff,
    })),
    messages: messageRows.map((message) => ({
      id: message.id,
      userId: message.userId,
      name: message.name,
      username: message.username,
      image: message.image,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
    })),
    serverNow: new Date().toISOString(),
  };
}
