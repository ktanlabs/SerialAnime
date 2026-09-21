export const LIBRARY_STATUSES = ["watching", "completed", "planned", "on_hold", "dropped"] as const;
export type LibraryStatus = (typeof LIBRARY_STATUSES)[number];

export const LIBRARY_STATUS_LABELS: Record<LibraryStatus, string> = {
  watching: "İzliyorum",
  completed: "Bitirdim",
  planned: "İzlemeyi planlıyorum",
  on_hold: "Ara verdim",
  dropped: "Bıraktım",
};

export function isLibraryStatus(value: unknown): value is LibraryStatus {
  return typeof value === "string" && (LIBRARY_STATUSES as readonly string[]).includes(value);
}

export const MAX_EPISODES_WATCHED = 10_000;

export interface LibraryProgressInput {
  status: LibraryStatus | null;
  episodesWatched: number;
  /** Animenin toplam bölüm sayısı; yayında olanlarda bilinmeyebilir (null). */
  totalEpisodes: number | null;
}

export interface LibraryProgress {
  status: LibraryStatus | null;
  episodesWatched: number;
}

/**
 * Durum ve izlenen bölüm sayısını tutarlı hale getirir:
 *  - izlenen bölüm 0…toplam (toplam biliniyorsa) aralığına sıkıştırılır,
 *  - "Bitirdim" ve toplam biliniyorsa izlenen = toplam,
 *  - "Planlıyorum" ise izlenen 0,
 *  - durum yokken ilerleme varsa durum "İzliyorum",
 *  - "İzliyorum" iken tüm bölümler izlenmişse otomatik "Bitirdim".
 */
export function normalizeLibraryProgress(input: LibraryProgressInput): LibraryProgress {
  const cap = input.totalEpisodes !== null && input.totalEpisodes > 0 ? input.totalEpisodes : MAX_EPISODES_WATCHED;
  let watched = Math.min(Math.max(Math.trunc(input.episodesWatched) || 0, 0), cap);
  let status = input.status;

  if (status === "completed" && input.totalEpisodes !== null && input.totalEpisodes > 0) {
    watched = input.totalEpisodes;
  }
  if (status === "planned") watched = 0;
  if (status === null && watched > 0) status = "watching";
  if (
    status === "watching" &&
    input.totalEpisodes !== null &&
    input.totalEpisodes > 0 &&
    watched === input.totalEpisodes
  ) {
    status = "completed";
  }

  return { status, episodesWatched: watched };
}

/** Kütüphane kaydının istemciye giden hali (puan yıldız olarak). */
export interface LibraryEntryDto {
  status: LibraryStatus | null;
  episodesWatched: number;
  /** 0,5–5 yıldız ya da null. */
  rating: number | null;
  liked: boolean;
  saved: boolean;
}

export const EMPTY_LIBRARY_ENTRY: LibraryEntryDto = {
  status: null,
  episodesWatched: 0,
  rating: null,
  liked: false,
  saved: false,
};
