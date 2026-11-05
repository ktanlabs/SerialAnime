import type { LibraryStatus } from "./library";

/**
 * MyAnimeList liste kaydı → kütüphane satırı (saf, testli). Alan adları MAL API v2'ye göredir
 * (`/users/@me/animelist?fields=list_status`): `list_status.status | score | num_episodes_watched | start_date | finish_date`.
 */
export interface MalListEntry {
  node: { id: number };
  list_status?: {
    status?: string;
    score?: number;
    num_episodes_watched?: number;
    start_date?: string;
    finish_date?: string;
  };
}

export interface MalImportRow {
  malId: number;
  status: LibraryStatus;
  episodesWatched: number;
  /** Yarım yıldız adımı. MAL puanı 1–10 tamsayıdır ve 10 → 5★ olduğundan adım sayısına BİREBİR eşittir. */
  ratingHalfSteps: number | null;
  startedAt: Date | null;
  completedAt: Date | null;
}

const STATUS_MAP: Record<string, LibraryStatus> = {
  watching: "watching",
  completed: "completed",
  on_hold: "on_hold",
  dropped: "dropped",
  plan_to_watch: "planned",
};

export function mapMalStatus(value: unknown): LibraryStatus | null {
  return typeof value === "string" && Object.hasOwn(STATUS_MAP, value) ? (STATUS_MAP[value] ?? null) : null;
}

/** "2020-05-17", "2020-05" ya da "2020" → UTC gece yarısı; geçersizse null (örn. 2020-02-30). */
export function parseMalDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = match[2] ? Number(match[2]) : 1;
  const day = match[3] ? Number(match[3]) : 1;
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid && year >= 1900 ? date : null;
}

export function mapMalEntry(entry: MalListEntry): MalImportRow | null {
  const malId = entry?.node?.id;
  if (!Number.isInteger(malId) || malId <= 0) return null;
  const status = mapMalStatus(entry.list_status?.status);
  if (!status) return null;

  const watched = entry.list_status?.num_episodes_watched;
  const score = entry.list_status?.score;
  return {
    malId,
    status,
    episodesWatched: typeof watched === "number" && Number.isInteger(watched) && watched >= 0 && watched <= 10_000 ? watched : 0,
    ratingHalfSteps: typeof score === "number" && Number.isInteger(score) && score >= 1 && score <= 10 ? score : null,
    startedAt: parseMalDate(entry.list_status?.start_date),
    completedAt: status === "completed" ? parseMalDate(entry.list_status?.finish_date) : null,
  };
}
