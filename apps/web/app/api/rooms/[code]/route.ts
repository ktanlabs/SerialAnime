import { and, asc, db, eq, schema } from "@serialanime/db";
import { getSessionUser } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import {
  ROOM_MESSAGE_MAX,
  addMember,
  clampMembers,
  findRoom,
  hashRoomPassword,
  isMember,
  loadRoomState,
  memberCount,
  normalizeCode,
  parseVisibility,
  reconcileRoom,
  verifyRoomPassword,
} from "@/lib/rooms/rooms";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ACTIVE_ROOM_TTL_MS = 6 * 60 * 60_000;

interface Context {
  params: Promise<{ code: string }>;
}

/** Oda durumu + yeni mesajlar. `?since=<son mesaj id>` yalnızca yeni mesajları getirir. */
export async function GET(request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return jsonError("unauthorized", 401);
  const code = normalizeCode((await context.params).code);
  if (!code) return jsonError("not_found", 404);
  let room = await findRoom(code);
  if (!room) return jsonError("not_found", 404);
  room = await reconcileRoom(room);
  if (!room.active) return jsonError("room_closed", 410);

  if (Date.now() - room.updatedAt.getTime() > ACTIVE_ROOM_TTL_MS) {
    await db.update(schema.watchRoom).set({ active: false }).where(eq(schema.watchRoom.id, room.id)).catch(() => undefined);
    return jsonError("room_closed", 410);
  }

  const member = await isMember(room.id, user.id);
  if (!member) {
    // Şifreli oda ancak şifreyle girilir; açık/bağlantı odasına sığarsa kendiliğinden katılınır.
    if (room.passwordHash) return jsonError("password_required", 403);
    if ((await memberCount(room.id)) >= room.maxMembers) return jsonError("room_full", 403);
    await addMember(room.id, user.id);
  } else {
    await db
      .update(schema.watchRoomMember)
      .set({ lastSeenAt: new Date() })
      .where(and(eq(schema.watchRoomMember.roomId, room.id), eq(schema.watchRoomMember.userId, user.id)))
      .catch(() => undefined);
  }

  const since = Math.max(0, Number(new URL(request.url).searchParams.get("since") ?? 0) || 0);
  return jsonOk(await loadRoomState(room, user.id, since));
}

/** Oda eylemleri: join · sync · message · heartbeat · leave. */
export async function POST(request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "rooms");
  if (block) return jsonError(block, 403);
  const code = normalizeCode((await context.params).code);
  if (!code) return jsonError("not_found", 404);
  let room = await findRoom(code);
  if (!room) return jsonError("not_found", 404);
  room = await reconcileRoom(room);
  if (!room.active) return jsonError("room_closed", 410);
  const body = await readJsonObject(request);
  const action = typeof body?.action === "string" ? body.action : "";

  if (action === "join") {
    const password = typeof body?.password === "string" ? body.password : "";
    if (!verifyRoomPassword(password, room.passwordHash)) return jsonError("wrong_password", 403);
    if (!(await isMember(room.id, user.id)) && (await memberCount(room.id)) >= room.maxMembers) {
      return jsonError("room_full", 403);
    }
    await addMember(room.id, user.id);
    return jsonOk(await loadRoomState(room, user.id, 0));
  }

  if (!(await isMember(room.id, user.id))) return jsonError("not_member", 403);

  if (action === "heartbeat") {
    await db
      .update(schema.watchRoomMember)
      .set({ lastSeenAt: new Date() })
      .where(and(eq(schema.watchRoomMember.roomId, room.id), eq(schema.watchRoomMember.userId, user.id)))
      .catch(() => undefined);
    return jsonOk({ ok: true });
  }

  if (action === "sync") {
    if (room.hostId !== user.id) return jsonError("forbidden", 403);
    const playing = body?.playing === true;
    const raw = Number(body?.positionSec);
    const positionSec = Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : room.positionSec;
    const now = new Date();
    await db
      .update(schema.watchRoom)
      .set({ isPlaying: playing, positionSec, positionAt: now })
      .where(eq(schema.watchRoom.id, room.id));
    return jsonOk({ ok: true, positionSec, isPlaying: playing, positionAt: now.toISOString() });
  }

  if (action === "message") {
    if (!room.chatEnabled) return jsonError("chat_disabled", 403);
    const text = typeof body?.body === "string" ? body.body.replace(/\s+/g, " ").trim() : "";
    if (!text) return jsonError("invalid_body", 400);
    if (text.length > ROOM_MESSAGE_MAX) return jsonError("too_long", 400);
    const inserted = await db
      .insert(schema.watchRoomMessage)
      .values({ roomId: room.id, userId: user.id, body: text })
      .returning({ id: schema.watchRoomMessage.id, createdAt: schema.watchRoomMessage.createdAt })
      .catch(() => []);
    const row = inserted[0];
    if (!row) return jsonError("server_error", 500);
    return jsonOk({
      message: {
        id: row.id,
        userId: user.id,
        name: user.name,
        username: user.username ?? null,
        image: user.image ?? null,
        body: text,
        createdAt: row.createdAt.toISOString(),
      },
    });
  }

  if (action === "leave") {
    await db
      .delete(schema.watchRoomMember)
      .where(and(eq(schema.watchRoomMember.roomId, room.id), eq(schema.watchRoomMember.userId, user.id)))
      .catch(() => undefined);
    if (room.hostId === user.id) {
      const nextMembers = await db
        .select({ userId: schema.watchRoomMember.userId })
        .from(schema.watchRoomMember)
        .where(eq(schema.watchRoomMember.roomId, room.id))
        .orderBy(asc(schema.watchRoomMember.joinedAt))
        .catch(() => []);
      if (nextMembers.length > 0) {
        const nextHost = nextMembers[0]?.userId;
        if (nextHost) {
          await db
            .update(schema.watchRoom)
            .set({ hostId: nextHost, updatedAt: new Date() })
            .where(eq(schema.watchRoom.id, room.id))
            .catch(() => undefined);
        } else {
          await db.update(schema.watchRoom).set({ active: false, updatedAt: new Date() }).where(eq(schema.watchRoom.id, room.id)).catch(() => undefined);
        }
      } else {
        await db.update(schema.watchRoom).set({ active: false, updatedAt: new Date() }).where(eq(schema.watchRoom.id, room.id)).catch(() => undefined);
      }
    }
    return jsonOk({ ok: true });
  }

  return jsonError("invalid_body", 400);
}

/** Oda ayarları — yalnızca oda sahibi. */
export async function PATCH(request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return jsonError("unauthorized", 401);
  const code = normalizeCode((await context.params).code);
  if (!code) return jsonError("not_found", 404);
  const room = await findRoom(code);
  if (!room) return jsonError("not_found", 404);
  if (room.hostId !== user.id) return jsonError("forbidden", 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const patch: Partial<typeof schema.watchRoom.$inferInsert> = {};
  if (body.visibility !== undefined) patch.visibility = parseVisibility(body.visibility);
  if (body.maxMembers !== undefined) patch.maxMembers = clampMembers(body.maxMembers);
  if (body.chatEnabled !== undefined) patch.chatEnabled = body.chatEnabled !== false;
  if (body.password !== undefined) {
    const password = typeof body.password === "string" ? body.password.trim().slice(0, 64) : "";
    patch.passwordHash = password ? hashRoomPassword(password) : null;
  }
  if (Object.keys(patch).length === 0) return jsonError("invalid_body", 400);
  if (patch.visibility === "private" && !(patch.passwordHash ?? room.passwordHash)) {
    return jsonError("password_required", 400);
  }

  const updated = await db
    .update(schema.watchRoom)
    .set(patch)
    .where(eq(schema.watchRoom.id, room.id))
    .returning()
    .catch(() => []);
  const next = updated[0];
  if (!next) return jsonError("server_error", 500);
  return jsonOk(await loadRoomState(next, user.id, 0));
}

/** Odayı kapat — yalnızca oda sahibi. */
export async function DELETE(_request: Request, context: Context) {
  const user = await getSessionUser();
  if (!user) return jsonError("unauthorized", 401);
  const code = normalizeCode((await context.params).code);
  if (!code) return jsonError("not_found", 404);
  const room = await findRoom(code);
  if (!room) return jsonError("not_found", 404);
  if (room.hostId !== user.id) return jsonError("forbidden", 403);
  await db.update(schema.watchRoom).set({ active: false }).where(eq(schema.watchRoom.id, room.id));
  return jsonOk({ ok: true });
}
