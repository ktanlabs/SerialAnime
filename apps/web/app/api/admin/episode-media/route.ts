import { refreshEpisodeMediaForAnime } from "@/lib/tmdb/episode-media";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Bölüm kapaklarını (TMDB) hemen çek. Kaynak bulucudaki "Kapakları getir" düğmesi kullanır.
 * Gövde: `{ animeId: number }`
 */
export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  const animeId = typeof body?.animeId === "number" ? body.animeId : Number(body?.animeId);
  if (!Number.isInteger(animeId) || animeId <= 0) return jsonError("invalid_anime", 400);

  const result = await refreshEpisodeMediaForAnime(animeId).catch(() => null);
  if (!result) return jsonError("tmdb_failed", 502);

  await writeAuditLog({
    actorId: check.user.id,
    action: "catalog.episode_media_refresh",
    targetType: "anime",
    targetId: String(animeId),
    metadata: { withStill: result.withStill, total: result.total, configured: result.configured },
  }).catch(() => undefined);

  return jsonOk(result);
}
