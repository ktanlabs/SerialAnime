import "server-only";

import { and, count, db, desc, eq, inArray, schema, sql } from "@serialanime/db";
import { extractDmcaTargets, toDmcaStatus, validateDmcaForm, type DmcaFormInput, type DmcaStatus, type DmcaTargets } from "@serialanime/shared";
import { SITE_URL } from "@/lib/core/site";
import { writeAuditLog } from "@/lib/moderation/audit";
import { unblockStreamsForDmca } from "@/lib/moderation/stream-blocks";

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

export async function listDmcaRequests(status: DmcaStatus, limit = 50): Promise<DmcaRequestView[]> {
  const rows = await db.select().from(schema.dmcaRequest).where(eq(schema.dmcaRequest.status, status)).orderBy(desc(schema.dmcaRequest.createdAt)).limit(limit);
  return rows.map((row) => ({ ...row, status: toDmcaStatus(row.status), createdAt: row.createdAt.toISOString() }));
}

export type ResolveDmcaResult =
  | {
      ok: true;
      disabledSources: number;
      blockedStreams: number;
      removedAnime: number;
      restoredSources: number;
      unblockedStreams: number;
    }
  | { ok: false; error: "not_found" };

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
 * Karşı bildirim kabul edilince, o talep yüzünden kapatılan video kaynaklarını yeniden açar.
 * Yalnızca kapatma nedeni bu talebe ait olan satırlara dokunur (`disabledReason`); başka bir
 * gerekçeyle kapatılmış kaynaklar kapalı kalır.
 */
export async function restoreSourcesForDmca(requestId: number): Promise<number> {
  const reason = `DMCA talebi #${requestId}`;
  const source = schema.videoSource;
  const rows = await db
    .update(source)
    .set({ enabled: true, disabledReason: null, updatedAt: sql`now()` })
    .where(and(eq(source.enabled, false), eq(source.disabledReason, reason)))
    .returning({ id: source.id });
  return rows.length;
}

/**
 * Kabul edilen talebin kapsamını OYNATMA katmanına uygular.
 *
 * `disableSourcesForDmca` yalnızca `video_sources` tablosunu işaretliyordu; oynatıcı o tabloyu hiç
 * okumuyor (akış `player_stream_cache`ten geliyor), yani kaldırma oynatmayı durdurmuyordu. Burada
 * hedefler `stream_blocks` tablosuna yazılır ve o bölümün önbelleği hemen silinir; `/api/player/stream`
 * engelli bölüm için 451 döner.
 */
export async function blockStreamsForDmca(requestId: number, targets: DmcaTargets): Promise<number> {
  const reason = `DMCA talebi #${requestId}`;
  const rows: { animeId: number; episodeNumber: number | null }[] = [];

  if (targets.animes.length > 0) {
    const found = await db
      .select({ id: schema.anime.id })
      .from(schema.anime)
      .where(inArray(schema.anime.anilistId, targets.animes));
    for (const row of found) rows.push({ animeId: row.id, episodeNumber: null });
  }

  if (targets.episodes.length > 0) {
    const found = await db
      .select({ id: schema.anime.id, anilistId: schema.anime.anilistId })
      .from(schema.anime)
      .where(inArray(schema.anime.anilistId, targets.episodes.map((target) => target.anilistId)));
    const byAnilistId = new Map(found.map((row) => [row.anilistId, row.id]));
    for (const target of targets.episodes) {
      const animeId = byAnilistId.get(target.anilistId);
      if (animeId) rows.push({ animeId, episodeNumber: target.episode });
    }
  }

  if (rows.length === 0) return 0;

  await db
    .insert(schema.streamBlock)
    .values(rows.map((row) => ({ ...row, reason, dmcaRequestId: requestId })))
    .onConflictDoNothing();

  // Engel aynı anda geçerli olsun: önbellekteki akış hemen düşer, bir sonraki istek yeniden çözmez.
  for (const row of rows) {
    await db
      .delete(schema.playerStreamCache)
      .where(
        row.episodeNumber === null
          ? eq(schema.playerStreamCache.animeId, row.animeId)
          : and(
              eq(schema.playerStreamCache.animeId, row.animeId),
              eq(schema.playerStreamCache.episodeNumber, row.episodeNumber),
            ),
      );
  }

  return rows.length;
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
  const blockedStreams = targets ? await blockStreamsForDmca(id, targets) : 0;
  const removedAnime = targets && options.removeAnime ? await removeAnimeForDmca(id, moderatorId, targets) : 0;

  /*
   * Karşı bildirim kabulü kaldırmayı geri alır: bu talebin yazdığı oynatma engelleri silinir ve
   * aynı talep yüzünden kapatılan video kaynakları yeniden açılır. Önbellekteki akış engel
   * yazılırken silinmişti; oynatma bir sonraki istekte yeniden çözülür.
   */
  const restoredSources = status === "counter_noticed" ? await restoreSourcesForDmca(id) : 0;
  const unblockedStreams = status === "counter_noticed" ? await unblockStreamsForDmca(id, moderatorId) : 0;

  await writeAuditLog({
    actorId: moderatorId,
    action: "dmca.resolve",
    targetType: "dmca_request",
    targetId: String(id),
    metadata: { status, disabledSources, blockedStreams, removedAnime, restoredSources, unblockedStreams },
  });
  return { ok: true, disabledSources, blockedStreams, removedAnime, restoredSources, unblockedStreams };
}
