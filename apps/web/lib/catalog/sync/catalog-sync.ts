import "server-only";

import { and, db, desc, eq, inArray, isNull, lte, or, schema, sql } from "@serialanime/db";
import { currentSeason, mapAniListMedia, nextSeason, type AniListMedia, type AnimeUpsert } from "@serialanime/shared";
import {
  AniListRateLimitError,
  fetchAiringPage,
  fetchMediaByAniListIds,
  fetchMediaByMalIds,
  fetchMediaPage,
  searchMedia,
  sleep,
} from "@/lib/catalog/anilist/client";
import { fetchMalRating } from "@/lib/catalog/jikan";

/** AniList anonim sınırı ~30 istek/dk: istekler arasında bu kadar beklenir. */
const ANILIST_GAP_MS = 2_200;
const JIKAN_GAP_MS = 450;
const RATING_RECHECK_DAYS = 30;
const BACKFILL_KEY = "backfill_popularity_page";
const LOCK_KEY = "catalog_sync_lock";
const LOCK_TTL_MS = 5 * 60 * 1000;

export interface SyncStats {
  ok: boolean;
  skipped?: string;
  requests: number;
  animeUpserted: number;
  airingUpserted: number;
  ratingsChecked: number;
  backfillPage: number | null;
  notes: string[];
}

interface SyncOptions {
  /** Toplam çalışma süresi bütçesi (ms). Vercel `maxDuration` altında kalmalı. */
  budgetMs?: number;
  includeAdult?: boolean;
  backfillPagesPerRun?: number;
  ratingChecksPerRun?: number;
}

/* ---------- Yazma yardımcıları ---------- */

const UPDATE_COLUMNS = {
  malId: "mal_id",
  slug: "slug",
  displayTitle: "display_title",
  titleRomaji: "title_romaji",
  titleEnglish: "title_english",
  titleNative: "title_native",
  synopsis: "synopsis",
  coverUrl: "cover_url",
  coverColor: "cover_color",
  bannerUrl: "banner_url",
  format: "format",
  status: "status",
  episodes: "episodes",
  durationMin: "duration_min",
  season: "season",
  seasonYear: "season_year",
  startDate: "start_date",
  endDate: "end_date",
  averageScore: "average_score",
  popularity: "popularity",
  trending: "trending",
  genres: "genres",
  studios: "studios",
  trailerSite: "trailer_site",
  trailerId: "trailer_id",
  nextEpisode: "next_episode",
  nextAiringAt: "next_airing_at",
} as const;

type UpdatableKey = keyof typeof UPDATE_COLUMNS;

async function upsertAnime(rows: AnimeUpsert[]): Promise<Map<number, number>> {
  const unique = new Map<number, AnimeUpsert>();
  for (const row of rows) unique.set(row.anilistId, row); // aynı deyimde tekrar eden satır hata verir
  if (unique.size === 0) return new Map();

  const set: Partial<Record<UpdatableKey | "isAdult" | "updatedAt", ReturnType<typeof sql>>> = {};
  for (const key of Object.keys(UPDATE_COLUMNS) as UpdatableKey[]) {
    set[key] = sql.raw(`excluded."${UPDATE_COLUMNS[key]}"`);
  }
  // Yaş kısıtı yalnızca yükselir: bir kez 18+ işaretlenen kayıt geri düşürülmez.
  set.isAdult = sql`${schema.anime.isAdult} or excluded."is_adult"`;
  set.updatedAt = sql`now()`;

  const returned = await db
    .insert(schema.anime)
    .values([...unique.values()])
    .onConflictDoUpdate({ target: schema.anime.anilistId, set })
    .returning({ id: schema.anime.id, anilistId: schema.anime.anilistId });

  return new Map(returned.map((row) => [row.anilistId, row.id]));
}

async function readState<T extends Record<string, unknown>>(key: string): Promise<T | null> {
  const [row] = await db.select().from(schema.syncState).where(eq(schema.syncState.key, key)).limit(1);
  return (row?.value as T | undefined) ?? null;
}

async function writeState(key: string, value: Record<string, unknown>): Promise<void> {
  await db
    .insert(schema.syncState)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.syncState.key, set: { value, updatedAt: sql`now()` } });
}

/* ---------- Adımlar ---------- */

async function enrichRatings(limit: number, deadline: number): Promise<number> {
  const recheckBefore = new Date(Date.now() - RATING_RECHECK_DAYS * 24 * 3600 * 1000);
  const candidates = await db
    .select({ id: schema.anime.id, malId: schema.anime.malId })
    .from(schema.anime)
    .where(
      and(
        sql`${schema.anime.malId} is not null`,
        isNull(schema.anime.malRatingCode),
        or(isNull(schema.anime.malRatingCheckedAt), lte(schema.anime.malRatingCheckedAt, recheckBefore)),
      ),
    )
    .orderBy(desc(sql`coalesce(${schema.anime.popularity}, 0)`))
    .limit(limit);

  let checked = 0;
  for (const candidate of candidates) {
    if (Date.now() > deadline || candidate.malId === null) break;

    const result = await fetchMalRating(candidate.malId);
    if (result.kind === "rate_limited") break;
    if (result.kind === "error") {
      await sleep(JIKAN_GAP_MS);
      continue;
    }

    await db
      .update(schema.anime)
      .set({
        malRatingCode: result.rating?.code ?? null,
        malRatingCheckedAt: sql`now()`,
        // MAL derecesi R+/Rx ise 18+ sayılır (yalnızca yükselir).
        ...(result.rating?.adult ? { isAdult: true } : {}),
      })
      .where(eq(schema.anime.id, candidate.id));

    checked += 1;
    await sleep(JIKAN_GAP_MS);
  }
  return checked;
}

/* ---------- Ana akış ---------- */

export async function runCatalogSync(options: SyncOptions = {}): Promise<SyncStats> {
  const started = Date.now();
  const budgetMs = options.budgetMs ?? 50_000;
  const deadline = started + budgetMs;
  const includeAdult = options.includeAdult ?? false;
  const stats: SyncStats = {
    ok: true,
    requests: 0,
    animeUpserted: 0,
    airingUpserted: 0,
    ratingsChecked: 0,
    backfillPage: null,
    notes: [],
  };

  // Çakışan çalıştırmaları önle (basit kilit; en kötü ihtimalle aynı veri iki kez yazılır).
  const lock = await readState<{ until?: number }>(LOCK_KEY);
  if (lock?.until && lock.until > Date.now()) {
    return { ...stats, ok: true, skipped: "Başka bir senkron çalışıyor." };
  }
  await writeState(LOCK_KEY, { until: Date.now() + LOCK_TTL_MS });

  const timeLeft = () => deadline - Date.now();
  const adultFilter = includeAdult ? undefined : false;

  const take = (media: AniListMedia[]): AnimeUpsert[] =>
    media.filter((m) => includeAdult || !m.isAdult).map(mapAniListMedia);

  const pull = async (fn: () => Promise<{ media: AniListMedia[]; hasNextPage: boolean }>) => {
    if (timeLeft() < ANILIST_GAP_MS * 2) return null;
    if (stats.requests > 0) await sleep(ANILIST_GAP_MS);
    stats.requests += 1;
    const page = await fn();
    const map = await upsertAnime(take(page.media));
    stats.animeUpserted += map.size;
    return page;
  };

  try {
    const now = new Date();
    const current = currentSeason(now);
    const upcoming = nextSeason(now);

    // 1) Trend, 2) bu sezon, 3) sonraki sezon
    await pull(() => fetchMediaPage({ page: 1, sort: ["TRENDING_DESC"], isAdult: adultFilter }));
    await pull(() =>
      fetchMediaPage({ page: 1, sort: ["POPULARITY_DESC"], season: current.season, seasonYear: current.year, isAdult: adultFilter }),
    );
    await pull(() =>
      fetchMediaPage({ page: 1, sort: ["POPULARITY_DESC"], season: upcoming.season, seasonYear: upcoming.year, isAdult: adultFilter }),
    );

    // 4) Önümüzdeki 7 günün yayın takvimi (bölüm bilgisiyle birlikte anime kaydı da gelir)
    const fromUnix = Math.floor(now.getTime() / 1000) - 3600;
    const toUnix = fromUnix + 7 * 24 * 3600;
    for (let page = 1; page <= 3; page += 1) {
      if (timeLeft() < ANILIST_GAP_MS * 2) break;
      if (stats.requests > 0) await sleep(ANILIST_GAP_MS);
      stats.requests += 1;

      const result = await fetchAiringPage({ page, fromUnix, toUnix });
      const visible = result.schedules.filter((s) => includeAdult || !s.media.isAdult);
      const idMap = await upsertAnime(visible.map((s) => mapAniListMedia(s.media)));
      stats.animeUpserted += idMap.size;

      const rows = visible.flatMap((s) => {
        const animeId = idMap.get(s.media.id);
        return animeId ? [{ id: s.id, animeId, episode: s.episode, airingAt: new Date(s.airingAt * 1000) }] : [];
      });
      if (rows.length > 0) {
        await db
          .insert(schema.airingSchedule)
          .values(rows)
          .onConflictDoUpdate({
            target: schema.airingSchedule.id,
            set: {
              animeId: sql`excluded."anime_id"`,
              episode: sql`excluded."episode"`,
              airingAt: sql`excluded."airing_at"`,
            },
          });
        stats.airingUpserted += rows.length;
      }
      if (!result.hasNextPage) break;
    }

    // 5) Katalogu yavaş yavaş büyüt: popülerlik sırasıyla sonraki sayfalar
    const cursor = (await readState<{ page?: number }>(BACKFILL_KEY))?.page ?? 1;
    let nextPage = cursor;
    for (let i = 0; i < (options.backfillPagesPerRun ?? 2); i += 1) {
      const page = await pull(() => fetchMediaPage({ page: nextPage, sort: ["POPULARITY_DESC"], isAdult: adultFilter }));
      if (!page) break;
      nextPage = page.hasNextPage ? nextPage + 1 : 1; // sona gelince başa dön (güncelleme turu)
    }
    stats.backfillPage = nextPage;
    await writeState(BACKFILL_KEY, { page: nextPage });

    // 6) Eski yayın kayıtlarını temizle
    await db.delete(schema.airingSchedule).where(lte(schema.airingSchedule.airingAt, new Date(Date.now() - 2 * 24 * 3600 * 1000)));

    // 7) MAL yaş derecesi zenginleştirmesi (kalan süre bütçesiyle)
    stats.ratingsChecked = await enrichRatings(options.ratingChecksPerRun ?? 25, deadline);
  } catch (error) {
    stats.ok = false;
    if (error instanceof AniListRateLimitError) {
      stats.notes.push(`AniList oran sınırı: ${error.retryAfterSeconds} sn sonra devam edilecek.`);
    } else {
      stats.notes.push(error instanceof Error ? error.message : "Bilinmeyen hata");
    }
  } finally {
    await writeState(LOCK_KEY, { until: 0 });
  }

  return stats;
}

/** Test/yönetim: yayın takviminden gelen animelerin dahili kimliklerini çözer. */
export async function resolveAnimeIds(anilistIds: number[]): Promise<Map<number, number>> {
  if (anilistIds.length === 0) return new Map();
  const rows = await db
    .select({ id: schema.anime.id, anilistId: schema.anime.anilistId })
    .from(schema.anime)
    .where(inArray(schema.anime.anilistId, anilistIds));
  return new Map(rows.map((row) => [row.anilistId, row.id]));
}

export interface EnsureByMalResult {
  /** Katalogda zaten olanlar dışında AniList'ten çekilip eklenenler. */
  added: number;
  /** `maxFetch` sınırı ya da AniList hız sınırı yüzünden bu turda denenmeyen eksikler. */
  deferred: number;
}

/**
 * MAL kimliğine göre katalogda OLMAYAN animeleri AniList'ten çekip ekler (MAL listesi içe aktarma).
 * AniList anonim sınırı için istekler arasında bekler; `maxFetch` ve hız sınırı aşılırsa kalanlar ertelenir
 * (kullanıcı içe aktarmayı sonra tekrar çalıştırınca devam eder). 18+ kayıtlar yalnızca `includeAdult` ise eklenir.
 */
export async function ensureAnimeByMalIds(malIds: number[], options: { maxFetch: number; includeAdult: boolean }): Promise<EnsureByMalResult> {
  if (malIds.length === 0) return { added: 0, deferred: 0 };

  const present = await db.select({ malId: schema.anime.malId }).from(schema.anime).where(inArray(schema.anime.malId, malIds));
  const have = new Set(present.map((row) => row.malId));
  const missing = malIds.filter((id) => !have.has(id));
  const toFetch = missing.slice(0, options.maxFetch);

  let added = 0;
  let fetched = 0;
  try {
    for (let index = 0; index < toFetch.length; index += 50) {
      if (index > 0) await sleep(ANILIST_GAP_MS);
      const media = await fetchMediaByMalIds(toFetch.slice(index, index + 50));
      fetched = Math.min(toFetch.length, index + 50);
      const rows = media.filter((item) => options.includeAdult || item.isAdult !== true).map(mapAniListMedia);
      added += (await upsertAnime(rows)).size;
    }
  } catch (error) {
    if (!(error instanceof AniListRateLimitError)) throw error;
  }
  return { added, deferred: missing.length - fetched };
}

const HYDRATE_KEY = "archive_hydrate_cursor";

export interface HydrateResult {
  /** AniList'ten gelen veriyle güncellenen kayıt sayısı. */
  updated: number;
  /** Bu turda işlenen arşiv kaydı sayısı. */
  processed: number;
  /** Henüz işlenmemiş kayıt sayısı; 0 ise tamamdır. */
  remaining: number;
  /** Hız sınırı yüzünden tur erken bitti. */
  rateLimited: boolean;
}

/**
 * Arşivden eklenen iskelet kayıtları (kapak/özet/stüdyo/popülerlik boş) AniList verisiyle doldurur.
 * Kayıtlar `anilist_id` ile aranır; böylece upsert hedefi eklenen satırın kendisidir. İlerleme `sync_state`
 * imlecinde tutulur: AniList'te bulunamayan ya da 18+ olduğu için atlanan kayıt aynı turda sonsuza dek denenmez.
 */
export async function hydrateArchiveAnime(options: { budgetMs: number; includeAdult: boolean }): Promise<HydrateResult> {
  const deadline = Date.now() + options.budgetMs;
  const cursor = (await readState<{ lastId?: number }>(HYDRATE_KEY))?.lastId ?? 0;

  let lastId = cursor;
  let updated = 0;
  let processed = 0;
  let rateLimited = false;

  try {
    while (Date.now() + ANILIST_GAP_MS * 2 < deadline) {
      const batch = await db
        .select({ id: schema.anime.id, anilistId: schema.anime.anilistId })
        .from(schema.anime)
        .where(and(isNull(schema.anime.coverUrl), sql`${schema.anime.id} > ${lastId}`))
        .orderBy(schema.anime.id)
        .limit(50);
      if (batch.length === 0) break;

      if (processed > 0) await sleep(ANILIST_GAP_MS);
      const media = await fetchMediaByAniListIds(batch.map((row) => row.anilistId));
      const rows = media.filter((item) => options.includeAdult || item.isAdult !== true).map(mapAniListMedia);
      updated += (await upsertAnime(rows)).size;

      processed += batch.length;
      lastId = batch[batch.length - 1]!.id;
      await writeState(HYDRATE_KEY, { lastId });
    }
  } catch (error) {
    if (!(error instanceof AniListRateLimitError)) throw error;
    rateLimited = true;
  }

  const [left] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.anime)
    .where(and(isNull(schema.anime.coverUrl), sql`${schema.anime.id} > ${lastId}`));
  return { updated, processed, remaining: left?.n ?? 0, rateLimited };
}

/** Hidrasyon imlecini başa alır (yeni bir içe aktarmadan sonra yeniden doldurmak için). */
export async function resetArchiveHydrateCursor(): Promise<void> {
  await writeState(HYDRATE_KEY, { lastId: 0 });
}

/* ---------- Yönetim paneli: tek kayıt / arama ---------- */

export interface CatalogSearchHit {
  anilistId: number;
  title: string;
  format: string | null;
  seasonYear: number | null;
  episodes: number | null;
  coverUrl: string | null;
  isAdult: boolean;
  /** Katalogda zaten var mı (varsa yeniden eklenmez, güncellenir). */
  inCatalog: boolean;
}

/** AniList'te başlık araması yapar ve sonuçların katalogda olup olmadığını işaretler. */
export async function searchCatalogCandidates(term: string): Promise<CatalogSearchHit[]> {
  const media = await searchMedia(term, 8);
  if (media.length === 0) return [];

  const known = await db
    .select({ anilistId: schema.anime.anilistId })
    .from(schema.anime)
    .where(inArray(schema.anime.anilistId, media.map((item) => item.id)));
  const have = new Set(known.map((row) => row.anilistId));

  return media.map((item) => ({
    anilistId: item.id,
    title: item.title.english || item.title.romaji || item.title.native || `#${item.id}`,
    format: item.format ?? null,
    seasonYear: item.seasonYear ?? null,
    episodes: item.episodes ?? null,
    coverUrl: item.coverImage?.large ?? item.coverImage?.extraLarge ?? null,
    isAdult: item.isAdult === true,
    inCatalog: have.has(item.id),
  }));
}

export interface ImportMediaResult {
  ok: boolean;
  /** Katalogdaki dahili kimlik. */
  id: number | null;
  slug: string | null;
  title: string | null;
  reason?: string;
}

/**
 * Tek bir AniList kaydını kataloğa ekler/günceller (yönetim paneli). 18+ kayıtlar bilinçli olarak
 * reddedilmez; `isAdult` bayrağı olduğu gibi yazılır ve katalog filtresi zaten gizler.
 */
export async function importAnimeByAniListId(anilistId: number): Promise<ImportMediaResult> {
  if (!Number.isInteger(anilistId) || anilistId <= 0) {
    return { ok: false, id: null, slug: null, title: null, reason: "invalid_id" };
  }

  const media = await fetchMediaByAniListIds([anilistId]);
  const found = media.find((item) => item.id === anilistId);
  if (!found) return { ok: false, id: null, slug: null, title: null, reason: "not_found" };

  const ids = await upsertAnime([mapAniListMedia(found)]);
  const id = ids.get(anilistId) ?? null;
  if (id === null) return { ok: false, id: null, slug: null, title: null, reason: "upsert_failed" };

  const [row] = await db
    .select({ slug: schema.anime.slug, title: schema.anime.displayTitle })
    .from(schema.anime)
    .where(eq(schema.anime.id, id))
    .limit(1);
  return { ok: true, id, slug: row?.slug ?? null, title: row?.title ?? null };
}
