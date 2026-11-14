import "server-only";

import { and, count, db, desc, eq, inArray, schema, sql } from "@serialanime/db";
import { extractDmcaTargets, validateDmcaForm, type DmcaFormInput, type DmcaStatus, type DmcaTargets } from "@serialanime/shared";
import { SITE_URL } from "@/lib/core/site";
import { writeAuditLog } from "@/lib/moderation/audit";

const HOURLY_LIMIT = 5;

export type SubmitDmcaResult = { ok: true; id: number } | { ok: false; error: "invalid_form" | "rate_limited"; field?: string };

/** IP bazlı sınırlama yok (kimliksiz istekte IP'yi kalıcı saklamak istemiyoruz); yalnızca e-posta bazlı. */
export async function submitDmcaRequest(input: DmcaFormInput): Promise<SubmitDmcaResult> {
  const validated = validateDmcaForm(input);
  if (!validated.ok) return { ok: false, error: "invalid_form", field: validated.error };

  const [hourly] = await db
    .select({ n: count() })
    .from(schema.dmcaRequest)
    .where(sql`${schema.dmcaRequest.complainantEmail} = ${validated.value.complainantEmail} and ${schema.dmcaRequest.createdAt} > now() - interval '1 hour'`);
  if ((hourly?.n ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "rate_limited" };

  const [row] = await db
    .insert(schema.dmcaRequest)
    .values({
      complainantName: validated.value.complainantName,
      complainantEmail: validated.value.complainantEmail,
      copyrightedWork: validated.value.copyrightedWork,
      infringingLocation: validated.value.infringingLocation,
      signature: validated.value.signature,
    })
    .returning({ id: schema.dmcaRequest.id });
  if (!row) throw new Error("DMCA talebi kaydedilemedi.");
  return { ok: true, id: row.id };
}

export interface DmcaRequestView {
  id: number;
  complainantName: string;
  complainantEmail: string;
  copyrightedWork: string;
  infringingLocation: string;
  status: DmcaStatus;
  createdAt: string;
}

const DMCA_STATUS_SET = new Set(["pending", "accepted", "rejected", "counter_noticed"]);
function toDmcaStatus(value: string): DmcaStatus {
  return DMCA_STATUS_SET.has(value) ? (value as DmcaStatus) : "pending";
}

export async function listDmcaRequests(status: DmcaStatus, limit = 50): Promise<DmcaRequestView[]> {
  const rows = await db.select().from(schema.dmcaRequest).where(eq(schema.dmcaRequest.status, status)).orderBy(desc(schema.dmcaRequest.createdAt)).limit(limit);
  return rows.map((row) => ({ ...row, status: toDmcaStatus(row.status), createdAt: row.createdAt.toISOString() }));
}

export type ResolveDmcaResult = { ok: true; disabledSources: number; removedAnime: number } | { ok: false; error: "not_found" };

/**
 * DMCA kabul edilince, talepteki adreslerin eşleştiği video kaynakları OTOMATİK kapatılır:
 * bölüm sayfası adresi → o bölümün kaynakları, anime sayfası adresi → animenin tüm kaynakları,
 * video adresi → adresi birebir aynı olan kaynak. Kayıtlar silinmez (arşivde kalır, kapatma nedeni
 * "DMCA talebi #id"); hak sahibinin onayı olmadan kendiliğinden geri açılmaz — yalnızca bir yönetici
 * elle açabilir. Eşleşmeyen adresler yok sayılır (yanlış içeriği kapatmamak için); moderatör elle karar verir.
 */
export async function disableSourcesForDmca(requestId: number, targets: DmcaTargets): Promise<number> {
  const reason = `DMCA talebi #${requestId}`;
  const closed = { enabled: false, disabledReason: reason, updatedAt: sql`now()` } as const;
  const source = schema.videoSource;
  let total = 0;

  if (targets.urls.length > 0) {
    const rows = await db.update(source).set(closed).where(and(eq(source.enabled, true), inArray(source.url, targets.urls))).returning({ id: source.id });
    total += rows.length;
  }

  const animeIdsOf = (anilistIds: number[]) =>
    db.select({ id: schema.anime.id }).from(schema.anime).where(inArray(schema.anime.anilistId, anilistIds));

  if (targets.animes.length > 0) {
    const rows = await db
      .update(source)
      .set(closed)
      .where(and(eq(source.enabled, true), inArray(source.animeId, animeIdsOf(targets.animes))))
      .returning({ id: source.id });
    total += rows.length;
  }

  for (const target of targets.episodes) {
    const rows = await db
      .update(source)
      .set(closed)
      .where(and(eq(source.enabled, true), eq(source.episodeNumber, target.episode), inArray(source.animeId, animeIdsOf([target.anilistId]))))
      .returning({ id: source.id });
    total += rows.length;
  }

  return total;
}

/**
 * DMCA talebi kabul edilirken istenirse eşleşen animeleri katalogdan tamamen kaldırır.
 * İlişkili kayıtlar (bölümler, yorumlar, kaynaklar) şemadaki cascade kurallarıyla birlikte silinir;
 * bu yüzden yalnızca açık onayla çağrılır ve denetim kaydına yazılır.
 */
export async function removeAnimeForDmca(requestId: number, moderatorId: string, targets: DmcaTargets): Promise<number> {
  if (targets.animes.length === 0) return 0;

  const rows = await db
    .select({ id: schema.anime.id, title: schema.anime.displayTitle, anilistId: schema.anime.anilistId })
    .from(schema.anime)
    .where(inArray(schema.anime.anilistId, targets.animes));
  if (rows.length === 0) return 0;

  await db.delete(schema.anime).where(inArray(schema.anime.id, rows.map((row) => row.id)));

  await writeAuditLog({
    actorId: moderatorId,
    action: "dmca.remove_anime",
    targetType: "dmca_request",
    targetId: String(requestId),
    metadata: { removed: rows.map((row) => ({ id: row.id, anilistId: row.anilistId, title: row.title })) },
  });

  return rows.length;
}

export async function resolveDmcaRequest(
  id: number,
  moderatorId: string,
  status: Exclude<DmcaStatus, "pending">,
  options: { removeAnime?: boolean } = {},
): Promise<ResolveDmcaResult> {
  const [updated] = await db
    .update(schema.dmcaRequest)
    .set({ status, handledBy: moderatorId, handledAt: sql`now()` })
    .where(eq(schema.dmcaRequest.id, id))
    .returning({ id: schema.dmcaRequest.id, infringingLocation: schema.dmcaRequest.infringingLocation });
  if (!updated) return { ok: false, error: "not_found" };

  const targets = status === "accepted" ? extractDmcaTargets(updated.infringingLocation, new URL(SITE_URL).host) : null;
  const disabledSources = targets ? await disableSourcesForDmca(id, targets) : 0;
  const removedAnime = targets && options.removeAnime ? await removeAnimeForDmca(id, moderatorId, targets) : 0;

  await writeAuditLog({
    actorId: moderatorId,
    action: "dmca.resolve",
    targetType: "dmca_request",
    targetId: String(id),
    metadata: { status, disabledSources, removedAnime },
  });
  return { ok: true, disabledSources, removedAnime };
}
