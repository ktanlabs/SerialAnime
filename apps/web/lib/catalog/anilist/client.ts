import "server-only";

import type { AniListMedia } from "@serialanime/shared";
import {
  AIRING_PAGE_QUERY,
  MEDIA_BY_ID_QUERY,
  MEDIA_BY_MAL_QUERY,
  MEDIA_PAGE_QUERY,
  MEDIA_SEARCH_QUERY,
} from "@/lib/catalog/anilist/queries";

const ENDPOINT = "https://graphql.anilist.co";
/** Bir bekleme bundan uzunsa beklemek yerine çalıştırmayı bitirip sonraki döngüye bırakırız. */
const MAX_INLINE_WAIT_MS = 15_000;

export class AniListRateLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super(`AniList oran sınırı: ${retryAfterSeconds} sn sonra tekrar dene.`);
    this.name = "AniListRateLimitError";
  }
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function request<T>(query: string, variables: Record<string, unknown>, attempt = 0): Promise<T> {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "60") || 60;
    if (attempt < 2 && retryAfter * 1000 <= MAX_INLINE_WAIT_MS) {
      await sleep(retryAfter * 1000 + 250);
      return request<T>(query, variables, attempt + 1);
    }
    throw new AniListRateLimitError(retryAfter);
  }

  if (!response.ok) {
    throw new Error(`AniList HTTP ${response.status}`);
  }

  const payload = (await response.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (payload.errors?.length || !payload.data) {
    throw new Error(`AniList GraphQL hatası: ${payload.errors?.map((e) => e.message).join("; ") ?? "veri yok"}`);
  }
  return payload.data;
}

export interface MediaPageOptions {
  page: number;
  perPage?: number;
  sort: Array<"TRENDING_DESC" | "POPULARITY_DESC" | "START_DATE_DESC">;
  season?: "WINTER" | "SPRING" | "SUMMER" | "FALL";
  seasonYear?: number;
  /** `false` → 18+ kayıtlar hiç çekilmez. `undefined` → filtre yok. */
  isAdult?: boolean;
}

export async function fetchMediaPage(options: MediaPageOptions) {
  const data = await request<{ Page: { pageInfo: { hasNextPage: boolean }; media: AniListMedia[] } }>(
    MEDIA_PAGE_QUERY,
    {
      page: options.page,
      perPage: options.perPage ?? 50,
      sort: options.sort,
      season: options.season ?? null,
      seasonYear: options.seasonYear ?? null,
      isAdult: options.isAdult ?? null,
    },
  );
  return { media: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
}

/** MAL kimliklerine karşılık gelen animeleri getirir (en fazla 50 kimlik). */
export async function fetchMediaByMalIds(malIds: number[]): Promise<AniListMedia[]> {
  const ids = malIds.slice(0, 50);
  if (ids.length === 0) return [];
  const data = await request<{ Page: { media: AniListMedia[] } }>(MEDIA_BY_MAL_QUERY, { ids, perPage: ids.length });
  return data.Page.media;
}

/** Başlığa göre AniList araması (yönetim paneli). Boş sorgu istek atmaz. */
export async function searchMedia(term: string, perPage = 8): Promise<AniListMedia[]> {
  const search = term.trim().slice(0, 80);
  if (search.length < 2) return [];
  const data = await request<{ Page: { media: AniListMedia[] } }>(MEDIA_SEARCH_QUERY, { search, perPage });
  return data.Page.media;
}

/** AniList kimliklerine karşılık gelen animeleri getirir (en fazla 50 kimlik). */
export async function fetchMediaByAniListIds(ids: number[]): Promise<AniListMedia[]> {
  const batch = ids.slice(0, 50);
  if (batch.length === 0) return [];
  const data = await request<{ Page: { media: AniListMedia[] } }>(MEDIA_BY_ID_QUERY, { ids: batch, perPage: batch.length });
  return data.Page.media;
}

export interface AiringSchedulePayload {
  id: number;
  airingAt: number;
  episode: number;
  media: AniListMedia;
}

export async function fetchAiringPage(options: { page: number; fromUnix: number; toUnix: number; perPage?: number }) {
  const data = await request<{
    Page: { pageInfo: { hasNextPage: boolean }; airingSchedules: AiringSchedulePayload[] };
  }>(AIRING_PAGE_QUERY, {
    page: options.page,
    perPage: options.perPage ?? 50,
    from: options.fromUnix,
    to: options.toUnix,
  });
  return { schedules: data.Page.airingSchedules, hasNextPage: data.Page.pageInfo.hasNextPage };
}
