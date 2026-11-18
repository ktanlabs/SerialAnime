import { db, eq, ilike, or, schema } from "@serialanime/db";
import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

const MAX_SYNOPSIS_LENGTH = 5000;

/**
 * Türkçe özet editörü (`catalog.edit`).
 *
 *  - `GET  /api/admin/catalog-synopsis?query=` → yerel katalogda başlık araması (en fazla 10)
 *  - `POST /api/admin/catalog-synopsis`        → `{ animeId, synopsisTr }` yazar; boş metin temizler
 *
 * AniList'ten gelen İngilizce `synopsis` alanına dokunulmaz; çeviri ayrı sütunda (`synopsis_tr`)
 * tutulur ve senkron/hidrasyon bu sütunu ezmez.
 */
export async function GET(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const query = (new URL(request.url).searchParams.get("query") ?? "").trim();
  if (query.length < 2) return jsonOk({ results: [] });

  const pattern = `%${query}%`;
  const rows = await db
    .select({
      id: schema.anime.id,
      slug: schema.anime.slug,
      displayTitle: schema.anime.displayTitle,
      synopsisTr: schema.anime.synopsisTr,
      synopsis: schema.anime.synopsis,
    })
    .from(schema.anime)
    .where(or(ilike(schema.anime.displayTitle, pattern), ilike(schema.anime.titleRomaji, pattern)))
    .limit(10);

  return jsonOk({
    results: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      displayTitle: row.displayTitle,
      synopsisTr: row.synopsisTr,
      hasOriginal: Boolean(row.synopsis),
    })),
  });
}

export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = parsePositiveInt(body.animeId);
  if (animeId === null) return jsonError("invalid_body", 400);
  if (typeof body.synopsisTr !== "string") return jsonError("invalid_body", 400);

  const trimmed = body.synopsisTr.trim();
  if (trimmed.length > MAX_SYNOPSIS_LENGTH) return jsonError("too_long", 400);
  const synopsisTr = trimmed.length > 0 ? trimmed : null;

  const updated = await db
    .update(schema.anime)
    .set({ synopsisTr })
    .where(eq(schema.anime.id, animeId))
    .returning({ id: schema.anime.id, slug: schema.anime.slug });

  const row = updated[0];
  if (!row) return jsonError("not_found", 404);

  await writeAuditLog({
    actorId: check.user.id,
    action: "catalog.synopsis_tr",
    targetType: "anime",
    targetId: String(row.id),
    metadata: { slug: row.slug, cleared: synopsisTr === null, length: synopsisTr?.length ?? 0 },
  });

  return jsonOk({ ok: true, animeId: row.id, slug: row.slug, synopsisTr });
}
