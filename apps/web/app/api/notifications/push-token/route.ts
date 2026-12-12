import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { db, eq, schema } from "@serialanime/db";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/**
 * Capacitor uygulamasından gelen cihaz push token'ını kaydeder.
 * Gövde: `{ token: string, platform: "ios" | "android" }`.
 * Tarayıcıda (token yok) çağrılaz; yalnızca native uygulama bu rotayı kullanır.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const token = typeof body.token === "string" ? body.token.trim() : "";
  const platform = body.platform === "ios" || body.platform === "android" ? body.platform : null;
  if (!token || !platform) return jsonError("invalid_body", 400);

  await db
    .update(schema.user)
    .set({ pushToken: token, pushPlatform: platform })
    .where(eq(schema.user.id, user.id));

  return jsonOk({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  await db
    .update(schema.user)
    .set({ pushToken: null, pushPlatform: null })
    .where(eq(schema.user.id, user.id));

  return jsonOk({ ok: true });
}