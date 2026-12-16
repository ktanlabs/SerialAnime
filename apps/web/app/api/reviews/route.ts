import { and, db, desc, eq, schema, sql } from "@serialanime/db";
import { findViewableAnime } from "@/lib/catalog/catalog";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";
import { canViewAuthorContent } from "@/lib/community/social";

export const dynamic = "force-dynamic";

const REVIEW_MAX_LENGTH = 1200;
const REVIEW_MIN_LENGTH = 10;

function parseScore(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10) return null;
  return value;
}

export async function GET(request: Request) {
  const animeId = parsePositiveInt(new URL(request.url).searchParams.get("animeId"));
  if (animeId === null) return jsonError("invalid_query", 400);

  const user = await sessionUserFromHeaders(request.headers);
  if (!(await findViewableAnime(user?.viewer ?? null, animeId))) return jsonError("not_found", 404);

  const rows = await db
    .select({
      id: schema.animeReview.id,
      score: schema.animeReview.score,
      body: schema.animeReview.body,
      updatedAt: schema.animeReview.updatedAt,
      userId: schema.animeReview.userId,
      name: schema.user.name,
      username: schema.user.username,
      image: schema.user.image,
      authorIsPrivate: schema.user.isPrivate,
    })
    .from(schema.animeReview)
    .innerJoin(schema.user, eq(schema.user.id, schema.animeReview.userId))
    .where(eq(schema.animeReview.animeId, animeId))
    .orderBy(desc(schema.animeReview.updatedAt))
    .limit(6)
    .catch(() => []);

  // Gizli hesap sahiplerinin incelemeleri takip/takipçi ilişkisi yoksa gösterilmez.
  const visibility = new Map<string, boolean>();
  await Promise.all(
    [...new Set(rows.filter((row) => row.authorIsPrivate).map((row) => row.userId))].map(async (authorId) => {
      visibility.set(authorId, await canViewAuthorContent(user?.id ?? null, authorId, true));
    }),
  );
  const visibleRows = rows.filter((row) => !row.authorIsPrivate || visibility.get(row.userId) === true);

  const [summary] = await db
    .select({
      count: sql<number>`count(*)::int`,
      average: sql<number | null>`avg(${schema.animeReview.score})`,
    })
    .from(schema.animeReview)
    .where(eq(schema.animeReview.animeId, animeId))
    .catch(() => [{ count: 0, average: null }]);

  const mine = user
    ? ((
        await db
          .select({ score: schema.animeReview.score, body: schema.animeReview.body })
          .from(schema.animeReview)
          .where(and(eq(schema.animeReview.animeId, animeId), eq(schema.animeReview.userId, user.id)))
          .limit(1)
          .catch(() => [])
      )[0] ?? null)
    : null;

  return jsonOk({
    reviews: visibleRows.map((row) => ({
      id: row.id,
      score: row.score,
      body: row.body,
      updatedAt: row.updatedAt.toISOString(),
      mine: row.userId === user?.id,
      author: { name: row.name, username: row.username, image: row.image },
    })),
    count: summary?.count ?? 0,
    average: summary?.average === null || summary?.average === undefined ? null : Number(summary.average),
    signedIn: user !== null,
    mine,
  });
}

/** `{ animeId, score, body }` — kendi eleştirini yazar ya da günceller. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "content");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = parsePositiveInt(body.animeId);
  const score = parseScore(body.score);
  if (animeId === null || score === null) return jsonError("invalid_body", 400);
  if (typeof body.body !== "string") return jsonError("invalid_body", 400);

  const text = body.body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < REVIEW_MIN_LENGTH) return jsonError("review_too_short", 400);
  if (text.length > REVIEW_MAX_LENGTH) return jsonError("review_too_long", 400);

  if (!(await findViewableAnime(user.viewer, animeId))) return jsonError("not_found", 404);

  await db
    .insert(schema.animeReview)
    .values({ animeId, userId: user.id, score, body: text })
    .onConflictDoUpdate({
      target: [schema.animeReview.animeId, schema.animeReview.userId],
      set: { score, body: text, updatedAt: new Date() },
    });

  return jsonOk({ ok: true });
}
