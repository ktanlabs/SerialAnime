import "server-only";

import { db, schema } from "@serialanime/db";
import { planArchiveImport, type ArchiveAnimeInsert, type ArchivePlan, type ArchiveRow, type ArchiveSkipReason } from "@serialanime/shared";

/** Bir turda yazılan satır sayısı (Neon WebSocket havuzu için rahat bir parti boyutu). */
export const ARCHIVE_IMPORT_CHUNK = 500;

export interface ArchiveImportResult {
  /** Plana giren toplam kayıt (eleme ve tekilleştirmeden sonra). */
  total: number;
  /** Bu turda işlenen kayıt sayısı. */
  processed: number;
  /** Bu turda gerçekten eklenen (zaten var olanlar hariç). */
  inserted: number;
  /** Sonraki tur için başlangıç; `null` ise bitti. */
  nextOffset: number | null;
  skipped: Record<ArchiveSkipReason, number>;
}

const cache = new Map<boolean, ArchivePlan>();

/** Tohum dosyası yalnızca içe aktarma çağrıldığında yüklenir; plan (eleme + tekilleştirme) kararlıdır. */
async function loadPlan(includeExplicit: boolean): Promise<ArchivePlan> {
  const cached = cache.get(includeExplicit);
  if (cached) return cached;
  const seed = (await import("@/data/catalog-seed.json")).default as unknown as ArchiveRow[];
  const plan = planArchiveImport(seed, { includeExplicit });
  cache.set(includeExplicit, plan);
  return plan;
}

/**
 * Arşiv katalog künyesini `anime` tablosuna ekler. `ON CONFLICT DO NOTHING`: AniList senkronuyla zaten gelmiş
 * (gerçek veri) kayıtların üzerine ASLA yazmaz; tekrar çalıştırmak güvenlidir (idempotent).
 */
export async function importArchiveCatalog(options: { offset: number; limit?: number; includeExplicit?: boolean }): Promise<ArchiveImportResult> {
  const plan = await loadPlan(options.includeExplicit === true);
  const limit = Math.min(Math.max(options.limit ?? ARCHIVE_IMPORT_CHUNK, 1), ARCHIVE_IMPORT_CHUNK);
  const offset = Math.max(options.offset, 0);
  const slice: ArchiveAnimeInsert[] = plan.rows.slice(offset, offset + limit);

  let inserted = 0;
  if (slice.length > 0) {
    const returned = await db.insert(schema.anime).values(slice).onConflictDoNothing().returning({ id: schema.anime.id });
    inserted = returned.length;
  }

  const next = offset + slice.length;
  return {
    total: plan.rows.length,
    processed: slice.length,
    inserted,
    nextOffset: next < plan.rows.length ? next : null,
    skipped: plan.skipped,
  };
}
