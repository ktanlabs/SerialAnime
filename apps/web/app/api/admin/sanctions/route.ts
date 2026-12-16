import { isSanctionType } from "@serialanime/shared";
import { issueSanction, listSanctionsForUser } from "@/lib/moderation/sanctions";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { requirePermission } from "@/lib/auth/require-permission";
import { findProfileByUsername } from "@/lib/community/social";

export const dynamic = "force-dynamic";

const PERMISSION_FOR_TYPE = {
  warn: "users.warn",
  mute: "users.mute",
  chat_ban: "users.mute",
  temp_ban: "users.ban",
  perma_ban: "users.ban",
} as const;

export async function GET(request: Request) {
  const check = await requirePermission(request, "users.warn"); // en hafif yetki: görüntüleme herkese açık bir yönetim yetkisiyle mümkün
  if (!check.ok) return check.response;

  const username = new URL(request.url).searchParams.get("username");
  if (!username) return jsonError("invalid_query", 400);

  const profile = await findProfileByUsername(username);
  if (!profile) return jsonError("not_found", 404);

  return jsonOk({ sanctions: await listSanctionsForUser(profile.id) });
}

/** `{ username, type, reason, expiresAt? }` — `expiresAt` yalnızca `temp_ban` için, ISO tarih. */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body || typeof body.username !== "string" || typeof body.reason !== "string" || !isSanctionType(body.type)) {
    return jsonError("invalid_body", 400);
  }

  // Her yaptırım türü kendi iznini gerektirir (ör. bir Editör kullanıcı yasaklayamaz).
  const check = await requirePermission(request, PERMISSION_FOR_TYPE[body.type]);
  if (!check.ok) return check.response;

  const profile = await findProfileByUsername(body.username);
  if (!profile) return jsonError("not_found", 404);

  let expiresAt: Date | null = null;
  if (body.type === "temp_ban") {
    if (typeof body.expiresAt !== "string") return jsonError("expires_at_required", 400);
    expiresAt = new Date(body.expiresAt);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) return jsonError("invalid_expires_at", 400);
  } else if (body.type === "chat_ban" && typeof body.expiresAt === "string" && body.expiresAt.length > 0) {
    // Sohbet banı süreli veya süresiz olabilir.
    expiresAt = new Date(body.expiresAt);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) return jsonError("invalid_expires_at", 400);
  }

  await issueSanction({ userId: profile.id, type: body.type, reason: body.reason, issuedBy: check.user.id, expiresAt });
  return jsonOk({ ok: true }, 201);
}

