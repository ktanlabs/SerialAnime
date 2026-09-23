import { db, eq, schema, sql } from "@ktanime/db";
import { jsonError, jsonOk, readJsonObject } from "@/lib/http";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.show !== "boolean") return jsonError("invalid_body", 400);

  await db.update(schema.user).set({ showOnlineStatus: body.show, updatedAt: sql`now()` }).where(eq(schema.user.id, user.id));
  return jsonOk({ show: body.show });
}
