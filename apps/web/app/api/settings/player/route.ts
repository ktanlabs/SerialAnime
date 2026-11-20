import { db, eq, schema, sql } from "@serialanime/db";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** Hesaba yazılan oynatıcı tercihleri (cihaz tercihleri localStorage'da kalır). */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const [row] = await db
    .select({
      autoSkipIntro: schema.user.autoSkipIntro,
      autoplayNextEpisode: schema.user.autoplayNextEpisode,
    })
    .from(schema.user)
    .where(eq(schema.user.id, user.id))
    .limit(1);

  return jsonOk({
    autoSkipIntro: row?.autoSkipIntro ?? false,
    autoplayNextEpisode: row?.autoplayNextEpisode ?? true,
  });
}

/** `{ autoSkipIntro?, autoplayNextEpisode? }` — gövdede bulunan alanlar değişir. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const changes: { autoSkipIntro?: boolean; autoplayNextEpisode?: boolean } = {};
  if ("autoSkipIntro" in body) {
    if (typeof body.autoSkipIntro !== "boolean") return jsonError("invalid_body", 400);
    changes.autoSkipIntro = body.autoSkipIntro;
  }
  if ("autoplayNextEpisode" in body) {
    if (typeof body.autoplayNextEpisode !== "boolean") return jsonError("invalid_body", 400);
    changes.autoplayNextEpisode = body.autoplayNextEpisode;
  }
  if (Object.keys(changes).length === 0) return jsonError("invalid_body", 400);

  await db.update(schema.user).set({ ...changes, updatedAt: sql`now()` }).where(eq(schema.user.id, user.id));
  return jsonOk(changes);
}
