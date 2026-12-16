import { and, desc, eq, gt, schema, sql } from "@serialanime/db";
import { db } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";
import { canViewItem } from "@serialanime/shared";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import {
  clampMembers,
  hashRoomPassword,
  newRoomCode,
  parseVisibility,
} from "@/lib/rooms/rooms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ACTIVE_ROOM_TTL_MS = 6 * 60 * 60_000;

async function uniqueCode(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = newRoomCode();
    const existing = await db
      .select({ id: schema.watchRoom.id })
      .from(schema.watchRoom)
      .where(eq(schema.watchRoom.code, code))
      .limit(1)
      .catch(() => []);
    if (existing.length === 0) return code;
  }
  return newRoomCode();
}

/**
 * Oda oluşturma.
 *
 * Gövde: `{ animeId, episodeNumber, visibility, password, maxMembers, chatEnabled }`.
 * Açık odalar 6 saat sonra kendiliğinden listeden düşer.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "rooms");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = parsePositiveInt(body.animeId);
  const episode = parsePositiveInt(body.episodeNumber, 5000);
  if (animeId === null || episode === null) return jsonError("invalid_body", 400);

  const animeRows = await db
    .select({ id: schema.anime.id, isAdult: schema.anime.isAdult })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1)
    .catch(() => []);
  const anime = animeRows[0];
  if (!anime) return jsonError("not_found", 404);
  if (!canViewItem(user.viewer, { isAdult: anime.isAdult })) return jsonError("forbidden", 403);

  const visibility = parseVisibility(body.visibility);
  const rawPassword = typeof body.password === "string" ? body.password.trim().slice(0, 64) : "";
  if (visibility === "private" && rawPassword.length < 4) return jsonError("password_required", 400);

  const values: typeof schema.watchRoom.$inferInsert = {
    code: await uniqueCode(),
    hostId: user.id,
    animeId,
    episodeNumber: episode,
    visibility,
    passwordHash: rawPassword ? hashRoomPassword(rawPassword) : null,
    maxMembers: clampMembers(body.maxMembers),
    chatEnabled: body.chatEnabled !== false,
  };

  const created = await db.insert(schema.watchRoom).values(values).returning().catch(() => []);
  const room = created[0];
  if (!room) return jsonError("server_error", 500);
  await db
    .insert(schema.watchRoomMember)
    .values({ roomId: room.id, userId: user.id })
    .onConflictDoNothing()
    .catch(() => undefined);

  return jsonOk({
    room: {
      code: room.code,
      animeId: room.animeId,
      episodeNumber: room.episodeNumber,
      visibility,
      hasPassword: Boolean(room.passwordHash),
      maxMembers: room.maxMembers,
      chatEnabled: room.chatEnabled,
    },
  });
}

/** Herkese açık, açık odalar (yalnızca `public`). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const cutoff = new Date(Date.now() - ACTIVE_ROOM_TTL_MS);
  const rows = await db
    .select({
      code: schema.watchRoom.code,
      animeId: schema.watchRoom.animeId,
      episodeNumber: schema.watchRoom.episodeNumber,
      hostId: schema.watchRoom.hostId,
      chatEnabled: schema.watchRoom.chatEnabled,
      createdAt: schema.watchRoom.createdAt,
    })
    .from(schema.watchRoom)
    .where(
      and(
        eq(schema.watchRoom.active, true),
        eq(schema.watchRoom.visibility, "public"),
        gt(schema.watchRoom.updatedAt, cutoff),
        sql`exists (select 1 from watch_room_member m where m.room_id = ${schema.watchRoom.id} and m.last_seen_at > now() - interval '60 seconds')`,
        animeId !== null ? eq(schema.watchRoom.animeId, animeId) : undefined,
      ),
    )
    .orderBy(desc(schema.watchRoom.updatedAt))
    .limit(20)
    .catch(() => []);

  return jsonOk({ rooms: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) });
}
