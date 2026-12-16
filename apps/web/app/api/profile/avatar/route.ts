import { and, db, eq, schema } from "@serialanime/db";
import { jsonError, jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { AVATAR_OPTIONS } from "@/lib/profile/avatars";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

/**
 * Profil resmi seçimi. Yalnızca `AVATAR_OPTIONS` içindeki hazır görseller kabul edilir
 * (keyfi URL yazılamaz). `key: "reset"` fotoğrafı kaldırır; Google ile giriş yapanlarda
 * sağlayıcı fotoğrafı bir sonraki girişte geri gelir.
 */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "profile");
  if (block) return jsonError(block, 403);

  const body = (await request.json().catch(() => null)) as { key?: unknown } | null;
  const key = typeof body?.key === "string" ? body.key : "";

  if (key === "reset") {
    await Promise.all([
      db.update(schema.user).set({ image: null }).where(eq(schema.user.id, user.id)),
      clearEquippedAvatar(user.id),
    ]);
    return jsonOk({ image: null });
  }

  const option = AVATAR_OPTIONS.find((item) => item.key === key);
  if (!option) return jsonError("invalid_avatar", 400);

  await Promise.all([
    db.update(schema.user).set({ image: option.src }).where(eq(schema.user.id, user.id)),
    // Hazır avatar seçimi, market avatarının kuşanmasını geçersiz kılar.
    clearEquippedAvatar(user.id),
  ]);
  return jsonOk({ image: option.src, name: option.name });
}

async function clearEquippedAvatar(userId: string): Promise<void> {
  await db
    .delete(schema.equippedItem)
    .where(and(eq(schema.equippedItem.userId, userId), eq(schema.equippedItem.kind, "avatar")))
    .catch(() => undefined);
}
