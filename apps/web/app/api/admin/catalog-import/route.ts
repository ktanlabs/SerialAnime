import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";
import { hydrateArchiveAnime, resetArchiveHydrateCursor } from "@/lib/catalog/sync/catalog-sync";
import { importArchiveCatalog } from "@/lib/catalog/sync/archive-import";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Hidrasyon turunun süre bütçesi: `maxDuration` altında kalmalı. */
const HYDRATE_BUDGET_MS = 45_000;

/**
 * Arşiv katalog künyesini içe aktarır ve AniList ile doldurur. Yalnızca `catalog.edit` izni olan yönetici.
 *
 *  - `{ action: "import", offset?: number }`  → künyeleri ekler (500'erli turlar; `nextOffset` null olana dek tekrar çağır)
 *  - `{ action: "hydrate" }`                  → kapak/özet/stüdyo/popülerliği AniList'ten doldurur (`remaining` 0 olana dek tekrar çağır)
 *  - `{ action: "reset_hydrate" }`            → hidrasyon imlecini başa alır
 *
 * Video bağlantılarıyla ilgisi yoktur: bu uç nokta yalnızca `anime` künyesine yazar.
 */
export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  if (body.action === "import") {
    const offset = typeof body.offset === "number" && Number.isInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
    const result = await importArchiveCatalog({ offset });
    if (offset === 0) {
      await writeAuditLog({ actorId: check.user.id, action: "catalog.archive_import", targetType: "catalog", metadata: { total: result.total } });
    }
    return jsonOk(result);
  }

  if (body.action === "hydrate") {
    const result = await hydrateArchiveAnime({ budgetMs: HYDRATE_BUDGET_MS, includeAdult: false });
    return jsonOk(result);
  }

  if (body.action === "reset_hydrate") {
    await resetArchiveHydrateCursor();
    return jsonOk({ ok: true });
  }

  return jsonError("invalid_body", 400);
}
