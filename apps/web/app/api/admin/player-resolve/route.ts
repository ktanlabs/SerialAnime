import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";
import { MAX_SCAN_EPISODES, scanAnimeSources } from "@/lib/player/scan";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_EPISODE = 5000;

/**
 * Anime kaynak bulucu (yönetici). Oynatıcının kullandığı çözümleyiciyi bölüm aralığı için
 * tetikler ve her bölümün önbellek durumunu döndürür. `dispatch: false` ile yalnızca rapor verir.
 *
 * Gövde: `{ animeId: number, from: number, to: number, dispatch?: boolean }`
 * Tek istekte en fazla `MAX_SCAN_EPISODES` (50) bölüm.
 */
export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = typeof body.animeId === "number" ? body.animeId : Number(body.animeId);
  const from = typeof body.from === "number" ? body.from : Number(body.from);
  const to = typeof body.to === "number" ? body.to : Number(body.to);
  const dispatch = body.dispatch !== false;

  if (!Number.isInteger(animeId) || animeId <= 0) return jsonError("invalid_anime", 400);
  if (!Number.isInteger(from) || !Number.isInteger(to)) return jsonError("invalid_range", 400);
  if (from < 1 || to < from || to > MAX_EPISODE) return jsonError("invalid_range", 400);
  if (to - from + 1 > MAX_SCAN_EPISODES) return jsonError("range_too_large", 400);

  const result = await scanAnimeSources({ animeId, from, to, dispatch });
  if (!result) return jsonError("not_found", 404);

  if (dispatch) {
    await writeAuditLog({
      actorId: check.user.id,
      action: "player.source_scan",
      targetType: "anime",
      targetId: String(animeId),
      metadata: { from, to, pending: result.summary.pending, ready: result.summary.ready },
    }).catch(() => undefined);
  }

  return jsonOk(result);
}
