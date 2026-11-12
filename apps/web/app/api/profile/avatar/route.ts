import { db, eq, schema } from "@serialanime/db";
import { jsonError, jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { AVATAR_OPTIONS } from "@/lib/profile/avatars";

export const dynamic = "force-dynamic";

/**
 * Profil resmi seçimi. Yalnızca `AVATAR_OPTIONS` içindeki hazır görseller kabul edilir
 * (keyfi URL yazılamaz). `key: "reset"` fotoğrafı kaldırır; Google ile giriş yapanlarda
 * sağlayıcı fotoğrafı bir sonraki girişte geri gelir.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = (await request.json().catch(() => null)) as { key?: unknown } | null;
  const key = typeof body?.key === "string" ? body.key : "";

  if (key === "reset") {
    await db.update(schema.user).set({ image: null }).where(eq(schema.user.id, user.id));
    return jsonOk({ image: null });
  }

  const option = AVATAR_OPTIONS.find((item) => item.key === key);
  if (!option) return jsonError("invalid_avatar", 400);

  await db.update(schema.user).set({ image: option.src }).where(eq(schema.user.id, user.id));
  return jsonOk({ image: option.src, name: option.name });
}
