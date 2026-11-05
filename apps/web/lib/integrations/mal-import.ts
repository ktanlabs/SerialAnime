import "server-only";

import { db, inArray, schema } from "@serialanime/db";
import { mapMalEntry, type MalImportRow, type MalListEntry } from "@serialanime/shared";
import { ensureAnimeByMalIds } from "@/lib/catalog/sync/catalog-sync";
import { fetchMalAnimeListPage, refreshAccessToken } from "@/lib/integrations/mal";
import { getMalCredentials, updateMalTokens } from "@/lib/integrations/mal-account";
import { claimCronSlot } from "@/lib/system/cron";

const MAX_PAGES = 10; // 10 × 1000 = en fazla 10.000 kayıt
const MIN_INTERVAL_MS = 10 * 60 * 1000;
const CATALOG_FETCH_PER_RUN = 400;
const REFRESH_MARGIN_MS = 60 * 1000;
const INSERT_CHUNK = 500;

export interface MalImportSummary {
  /** MAL listesinde okunan geçerli kayıt sayısı. */
  listed: number;
  imported: number;
  /** Kütüphanende zaten olan kayıtlar: DEĞİŞTİRİLMEZ. */
  alreadyInLibrary: number;
  /** Katalogda bulunamayan / bu turda eklenemeyen kayıtlar. */
  notInCatalog: number;
  /** Liste 10.000 kaydı aşıyorsa ya da katalog ekleme ertelendiyse true: içe aktarmayı tekrar çalıştır. */
  incomplete: boolean;
}

export type MalImportResult =
  | { ok: true; summary: MalImportSummary }
  | { ok: false; error: "not_linked" | "reauth_required" | "too_soon" | "mal_unavailable" };

/**
 * MAL listesini kütüphaneye aktarır. Muhafazakârdır: kütüphanede olan hiçbir kayıt ezilmez; XP/etkinlik üretmez.
 * Katalogda olmayan animeler AniList'ten (idMal ile) çekilip eklenir; tur başına en fazla `CATALOG_FETCH_PER_RUN` adet,
 * kalanlar için içe aktarma tekrar çalıştırılabilir.
 */
export async function importMalList(userId: string): Promise<MalImportResult> {
  const credentials = await getMalCredentials(userId);
  if (!credentials) return { ok: false, error: "not_linked" };

  let accessToken = credentials.accessToken;
  const refresh = async (): Promise<boolean> => {
    const result = await refreshAccessToken(credentials.refreshToken);
    if (!result.ok) return false;
    accessToken = result.value.access_token;
    await updateMalTokens(userId, {
      accessToken: result.value.access_token,
      refreshToken: result.value.refresh_token,
      expiresInSeconds: result.value.expires_in,
    });
    return true;
  };

  if (credentials.expiresAt.getTime() - Date.now() < REFRESH_MARGIN_MS && !(await refresh())) {
    return { ok: false, error: "reauth_required" };
  }
  if (!(await claimCronSlot(`mal-import:${userId}`, MIN_INTERVAL_MS))) return { ok: false, error: "too_soon" };

  /* 1) Listeyi çek. */
  const entries: MalListEntry[] = [];
  let hasNext = false;
  let refreshed = false;
  for (let page = 0; page < MAX_PAGES; page++) {
    let result = await fetchMalAnimeListPage(accessToken, page * 1000);
    if (!result.ok && result.status === 401 && !refreshed) {
      refreshed = true;
      if (!(await refresh())) return { ok: false, error: "reauth_required" };
      result = await fetchMalAnimeListPage(accessToken, page * 1000);
    }
    if (!result.ok) return { ok: false, error: result.status === 401 ? "reauth_required" : "mal_unavailable" };
    entries.push(...result.entries);
    hasNext = result.hasNext;
    if (!hasNext) break;
  }

  const rows = new Map<number, MalImportRow>();
  for (const entry of entries) {
    const row = mapMalEntry(entry);
    if (row) rows.set(row.malId, row);
  }
  const malIds = [...rows.keys()];

  /* 2) Eksik animeleri kataloğa ekle (AniList). Hata olursa eldekiyle devam edilir. */
  let deferred = 0;
  try {
    const ensured = await ensureAnimeByMalIds(malIds, { maxFetch: CATALOG_FETCH_PER_RUN, includeAdult: process.env.CATALOG_INCLUDE_ADULT === "true" });
    deferred = ensured.deferred;
  } catch {
    deferred = 1;
  }

  /* 3) MAL kimliği → dahili anime kimliği. */
  const catalog = malIds.length
    ? await db.select({ id: schema.anime.id, malId: schema.anime.malId }).from(schema.anime).where(inArray(schema.anime.malId, malIds))
    : [];
  const animeIdByMal = new Map<number, number>();
  for (const row of catalog) if (row.malId !== null) animeIdByMal.set(row.malId, row.id);

  /* 4) Kütüphaneye yaz; var olan kayıtlara dokunma. */
  const values = [...rows.values()].flatMap((row) => {
    const animeId = animeIdByMal.get(row.malId);
    return animeId === undefined
      ? []
      : [
          {
            userId,
            animeId,
            status: row.status,
            episodesWatched: row.episodesWatched,
            ratingHalfSteps: row.ratingHalfSteps,
            startedAt: row.startedAt,
            completedAt: row.completedAt,
          },
        ];
  });

  let imported = 0;
  for (let index = 0; index < values.length; index += INSERT_CHUNK) {
    const inserted = await db
      .insert(schema.libraryEntry)
      .values(values.slice(index, index + INSERT_CHUNK))
      .onConflictDoNothing()
      .returning({ id: schema.libraryEntry.id });
    imported += inserted.length;
  }

  return {
    ok: true,
    summary: {
      listed: rows.size,
      imported,
      alreadyInLibrary: values.length - imported,
      notInCatalog: rows.size - values.length,
      incomplete: hasNext || deferred > 0,
    },
  };
}
