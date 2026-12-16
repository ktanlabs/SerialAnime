import { db, eq, schema } from "@serialanime/db";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { interactionBlock } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

const MAX_LENGTH = 160;

/** Profil durum metni (`user.bio`). Boş gönderim alanı temizler. */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const block = interactionBlock(user, "profile");
  if (block) return jsonError(block, 403);

  const body = await readJsonObject(request);
  if (!body || typeof body.bio !== "string") return jsonError("invalid_body", 400);

  const bio = body.bio.trim().replace(/\s+/g, " ").slice(0, MAX_LENGTH);
  await db.update(schema.user).set({ bio: bio || null }).where(eq(schema.user.id, user.id));
  return jsonOk({ bio: bio || null });
}
