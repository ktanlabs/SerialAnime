import { validateVideoSourceInput } from "@serialanime/shared";
import { and, asc, db, eq, schema } from "@serialanime/db";
import { requirePermission } from "@/lib/auth/require-permission";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

/** `?anilistId=123&episode=4` — bir animenin (isteğe bağlı: tek bölümün) kaynakları, kapalı olanlar dahil. */
export async function GET(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const params = new URL(request.url).searchParams;
  const anilistId = parsePositiveInt(params.get("anilistId"));
  if (anilistId === null) return jsonError("invalid_query", 400);
  const episode = params.get("episode") ? parsePositiveInt(params.get("episode"), 5000) : null;

  const anime = await findAnimeByAnilistId(anilistId).catch(() => null);
  if (!anime) return jsonError("anime_not_found", 404);

  const rows = await db
    .select()
    .from(schema.videoSource)
    .where(
      episode === null
        ? eq(schema.videoSource.animeId, anime.id)
        : and(eq(schema.videoSource.animeId, anime.id), eq(schema.videoSource.episodeNumber, episode)),
    )
    .orderBy(asc(schema.videoSource.episodeNumber), asc(schema.videoSource.id))
    .limit(500);

  return jsonOk({
    anime: { id: anime.id, title: anime.displayTitle },
    sources: rows.map((row) => ({
      id: row.id,
      episode: row.episodeNumber,
      kind: row.kind,
      url: row.url,
      label: row.label,
      licenseHolder: row.licenseHolder,
      licenseProof: row.licenseProof,
      enabled: row.enabled,
      disabledReason: row.disabledReason,
      createdAt: row.createdAt.toISOString(),
    })),
  });
}

const ERROR_STATUS: Record<string, number> = { anime_not_found: 404 };

/**
 * `{ anilistId, episode, kind: "file"|"hls"|"youtube", url, label?, licenseHolder, licenseProof, subtitles?, introStartSec?, introEndSec?, outroStartSec? }`
 * Hak sahibi ve belge kaydı olmadan kaynak EKLENEMEZ (bkz. `validateVideoSourceInput`).
 */
export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  const anilistId = body ? parsePositiveInt(body.anilistId) : null;
  if (!body || anilistId === null) return jsonError("invalid_body", 400);

  const parsed = validateVideoSourceInput(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const anime = await findAnimeByAnilistId(anilistId).catch(() => null);
  if (!anime) return jsonError("anime_not_found", ERROR_STATUS.anime_not_found);

  const input = parsed.value;
  const [created] = await db
    .insert(schema.videoSource)
    .values({
      animeId: anime.id,
      episodeNumber: input.episode,
      kind: input.kind,
      url: input.url,
      label: input.label,
      licenseHolder: input.licenseHolder,
      licenseProof: input.licenseProof,
      subtitles: input.subtitles,
      introStartSec: input.introStartSec,
      introEndSec: input.introEndSec,
      outroStartSec: input.outroStartSec,
      createdBy: check.user.id,
    })
    .returning({ id: schema.videoSource.id });
  if (!created) return jsonError("insert_failed", 500);

  await writeAuditLog({
    actorId: check.user.id,
    action: "video_source.add",
    targetType: "video_source",
    targetId: String(created.id),
    metadata: { anilistId, episode: input.episode, kind: input.kind, licenseHolder: input.licenseHolder },
  });
  return jsonOk({ id: created.id }, 201);
}
