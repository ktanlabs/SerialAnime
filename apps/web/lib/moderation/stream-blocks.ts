import "server-only";

import { desc, db, eq, schema } from "@serialanime/db";
import { toDmcaStatus, type DmcaStatus } from "@serialanime/shared";
import { writeAuditLog } from "@/lib/moderation/audit";

/**
 * Oynatma engelleri (`stream_blocks`) yönetimi.
 *
 * Engel DMCA kabulünde otomatik yazılır (bkz. `lib/moderation/dmca.ts`), ama tek yönlü kalmamalı:
 * hak sahibi yanlış bildirimde bulunmuş olabilir ya da karşı bildirim kabul edilir. Bu modül
 * engelleri listeler ve KALDIRIR. Engel kaldırılınca oynatma bir sonraki istekte yeniden çözülür
 * (önbellek engel yazılırken silinmişti). Kaldırma işlemi denetim günlüğüne yazılır.
 */
export interface StreamBlockView {
  /** `stream_blocks.id` — kaldırma işleminin hedefi. */
  blockId: number;
  animeId: number;
  animeTitle: string;
  animeSlug: string;
  /** null = animenin tüm bölümleri engelli. */
  episodeNumber: number | null;
  reason: string;
  dmcaRequestId: number | null;
  dmcaStatus: DmcaStatus | null;
  createdAt: string;
}

/** Liste ve tek kayıt okuma aynı alanları kullanır. */
function selectBlocks() {
  return db
    .select({
      blockId: schema.streamBlock.id,
      animeId: schema.streamBlock.animeId,
      animeTitle: schema.anime.displayTitle,
      animeSlug: schema.anime.slug,
      episodeNumber: schema.streamBlock.episodeNumber,
      reason: schema.streamBlock.reason,
      dmcaRequestId: schema.streamBlock.dmcaRequestId,
      dmcaStatus: schema.dmcaRequest.status,
      createdAt: schema.streamBlock.createdAt,
    })
    .from(schema.streamBlock)
    .innerJoin(schema.anime, eq(schema.streamBlock.animeId, schema.anime.id))
    .leftJoin(schema.dmcaRequest, eq(schema.streamBlock.dmcaRequestId, schema.dmcaRequest.id));
}

interface BlockRow {
  blockId: number;
  animeId: number;
  animeTitle: string;
  animeSlug: string;
  episodeNumber: number | null;
  reason: string;
  dmcaRequestId: number | null;
  dmcaStatus: string | null;
  createdAt: Date;
}

function toView(row: BlockRow): StreamBlockView {
  return {
    ...row,
    dmcaStatus: row.dmcaStatus === null ? null : toDmcaStatus(row.dmcaStatus),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listStreamBlocks(limit = 100): Promise<StreamBlockView[]> {
  const rows = await selectBlocks().orderBy(desc(schema.streamBlock.createdAt)).limit(limit);
  return rows.map(toView);
}

export type UnblockStreamResult = { ok: true; removed: StreamBlockView } | { ok: false; error: "not_found" };

/** Tek bir engeli kaldırır. Kayıt yoksa `not_found` (başka bir yönetici aynı anda kaldırmış olabilir). */
export async function unblockStream(blockId: number, moderatorId: string): Promise<UnblockStreamResult> {
  const [row] = await selectBlocks().where(eq(schema.streamBlock.id, blockId)).limit(1);
  if (!row) return { ok: false, error: "not_found" };

  await db.delete(schema.streamBlock).where(eq(schema.streamBlock.id, blockId));
  const removed = toView(row);

  await writeAuditLog({
    actorId: moderatorId,
    action: "stream_block.unblock",
    targetType: "stream_block",
    targetId: String(blockId),
    metadata: {
      animeId: removed.animeId,
      animeTitle: removed.animeTitle,
      episodeNumber: removed.episodeNumber,
      reason: removed.reason,
      dmcaRequestId: removed.dmcaRequestId,
    },
  });

  return { ok: true, removed };
}

/**
 * Bir DMCA talebinin yazdığı TÜM engelleri kaldırır (karşı bildirim kabulü).
 * Yalnızca bu talebe bağlı kayıtlar silinir; elle eklenen engeller korunur.
 */
export async function unblockStreamsForDmca(dmcaRequestId: number, moderatorId: string): Promise<number> {
  const removed = await db
    .delete(schema.streamBlock)
    .where(eq(schema.streamBlock.dmcaRequestId, dmcaRequestId))
    .returning({
      id: schema.streamBlock.id,
      animeId: schema.streamBlock.animeId,
      episodeNumber: schema.streamBlock.episodeNumber,
    });
  if (removed.length === 0) return 0;

  await writeAuditLog({
    actorId: moderatorId,
    action: "stream_block.unblock_dmca",
    targetType: "dmca_request",
    targetId: String(dmcaRequestId),
    metadata: { removed },
  });

  return removed.length;
}
