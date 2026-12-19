import type { Result } from "./core";

export const LIBRARY_STATUSES = ["watching", "completed", "planned", "on_hold", "dropped"] as const;
export type LibraryStatus = (typeof LIBRARY_STATUSES)[number];

export function isLibraryStatus(value: unknown): value is LibraryStatus {
  return typeof value === "string" && (LIBRARY_STATUSES as readonly string[]).includes(value);
}

export const MAX_EPISODES_WATCHED = 10000;

export interface LibraryEntryDto {
  animeId?: number;
  status: LibraryStatus | null;
  episodesWatched: number;
  rating: number | null;
  ratingHalfSteps?: number | null;
  liked: boolean;
  saved: boolean;
  notes?: string | null;
  updatedAt?: string | null;
}

export const EMPTY_LIBRARY_ENTRY: LibraryEntryDto = {
  status: null,
  episodesWatched: 0,
  rating: null,
  ratingHalfSteps: null,
  liked: false,
  saved: false,
  notes: null,
  updatedAt: null,
};

export function validateProgress(
  positionSecRaw: unknown,
  durationSecRaw?: unknown,
): Result<{ positionSec: number; durationSec: number }, "invalid"> {
  const pos = typeof positionSecRaw === "number" ? positionSecRaw : Number(positionSecRaw);
  const dur = durationSecRaw === undefined ? 0 : typeof durationSecRaw === "number" ? durationSecRaw : Number(durationSecRaw);
  if (!Number.isFinite(pos) || pos < 0 || !Number.isFinite(dur) || dur < 0) return { ok: false, error: "invalid" };
  return { ok: true, value: { positionSec: Math.floor(pos), durationSec: Math.floor(dur) } };
}

export function validateRating(raw: unknown): Result<number | null, "invalid"> {
  if (raw === null || raw === undefined || raw === "") return { ok: true, value: null };
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 1 || num > 10) return { ok: false, error: "invalid" };
  return { ok: true, value: Math.round(num) };
}

export function isEpisodeComplete(
  progressOrPos: { positionSec: number; durationSec: number } | number,
  durationSecArg?: number,
): boolean {
  const positionSec = typeof progressOrPos === "number" ? progressOrPos : progressOrPos.positionSec;
  const durationSec = typeof progressOrPos === "number" ? (durationSecArg ?? 0) : progressOrPos.durationSec;
  if (!Number.isFinite(positionSec) || !Number.isFinite(durationSec) || durationSec <= 0) return false;
  return positionSec / durationSec >= 0.8;
}

export function normalizeLibraryProgress(input: {
  status: LibraryStatus | null;
  episodesWatched: number;
  totalEpisodes: number | null;
}): { status: LibraryStatus | null; episodesWatched: number } {
  const clean = Math.max(0, Math.floor(input.episodesWatched));
  const clamped = input.totalEpisodes && input.totalEpisodes > 0 ? Math.min(clean, input.totalEpisodes) : clean;
  let status = input.status;
  if (input.totalEpisodes && input.totalEpisodes > 0 && clamped >= input.totalEpisodes) {
    status = "completed";
  } else if (clamped > 0 && (status === null || status === "planned")) {
    status = "watching";
  }
  return { status, episodesWatched: clamped };
}

export function nextLibraryStatusFor(current: LibraryStatus | null, episodesWatched: number, totalEpisodes?: number | null): LibraryStatus | null {
  if (totalEpisodes && totalEpisodes > 0 && episodesWatched >= totalEpisodes) return "completed";
  if (episodesWatched > 0 && (current === null || current === "planned")) return "watching";
  return current;
}

export const LISTS_PER_USER_MAX = 25;
export const ITEMS_PER_LIST_MAX = 500;
export const LIST_NAME_MAX = 80;
export const LIST_DESCRIPTION_MAX = 400;
export const LIST_NOTE_MAX = 300;

export const LIST_NAME_ERROR_MESSAGES: Record<string, string> = {
  empty: "Liste adı gerekli.",
  too_long: `Liste adı en fazla ${LIST_NAME_MAX} karakter olabilir.`,
};

export type ListVisibility = "public" | "private" | "unlisted";

export const LIST_VISIBILITY_LABELS: Record<ListVisibility, string> = {
  public: "Herkese açık",
  unlisted: "Bağlantısı olanlar",
  private: "Gizli",
};

export function isListVisibility(value: unknown): value is ListVisibility {
  return value === "public" || value === "private" || value === "unlisted";
}

export function validateListName(raw: unknown): Result<string, "empty" | "too_long"> {
  if (typeof raw !== "string") return { ok: false, error: "empty" };
  const name = raw.trim();
  if (!name) return { ok: false, error: "empty" };
  if (name.length > LIST_NAME_MAX) return { ok: false, error: "too_long" };
  return { ok: true, value: name };
}

export function validateReorder<T>(existingIds: T[], submittedIds: T[]): Result<T[], "mismatch"> {
  if (existingIds.length !== submittedIds.length) return { ok: false, error: "mismatch" };
  const set = new Set(existingIds);
  if (submittedIds.some((id) => !set.has(id))) return { ok: false, error: "mismatch" };
  return { ok: true, value: [...submittedIds] };
}

export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) return [...items];
  const next = [...items];
  const [item] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, item!);
  return next;
}

export const SHOWCASE_ANIME_LIMIT = 6;
export const SOCIAL_LINKS_LIMIT = 5;

export function normalizeShowcaseAnimeIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const id of raw) {
    const num = Number(id);
    if (Number.isSafeInteger(num) && num > 0 && !out.includes(num)) out.push(num);
    if (out.length >= SHOWCASE_ANIME_LIMIT) break;
  }
  return out;
}

export function normalizeShowcaseBadgeIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const id of raw) {
    if (typeof id === "string" && id.trim() && !out.includes(id.trim())) out.push(id.trim());
    if (out.length >= 6) break;
  }
  return out;
}

export const SOCIAL_LINK_LABELS = ["mal", "anilist", "twitter", "instagram", "discord", "youtube", "website"] as const;
export type SocialLinkLabel = (typeof SOCIAL_LINK_LABELS)[number];

export const SOCIAL_LINK_LABEL_TEXT: Record<SocialLinkLabel, string> = {
  mal: "MyAnimeList",
  anilist: "AniList",
  twitter: "X / Twitter",
  instagram: "Instagram",
  discord: "Discord",
  youtube: "YouTube",
  website: "Web Sitesi",
};

export const SOCIAL_LINK_PLACEHOLDERS: Record<SocialLinkLabel, string> = {
  mal: "https://myanimelist.net/profile/...",
  anilist: "https://anilist.co/user/...",
  twitter: "https://x.com/...",
  instagram: "https://instagram.com/...",
  discord: "kullanici_adi",
  youtube: "https://youtube.com/@...",
  website: "https://...",
};

export interface ProfileSocialLink {
  label: SocialLinkLabel;
  url: string;
}

export function isSocialLinkLabel(value: unknown): value is SocialLinkLabel {
  return typeof value === "string" && (SOCIAL_LINK_LABELS as readonly string[]).includes(value);
}

export function normalizeSocialLinks(raw: unknown): ProfileSocialLink[] {
  if (!Array.isArray(raw)) return [];
  const out: ProfileSocialLink[] = [];
  for (const item of raw.slice(0, SOCIAL_LINKS_LIMIT)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as { label?: unknown; url?: unknown };
    if (!isSocialLinkLabel(obj.label) || typeof obj.url !== "string") continue;
    const url = obj.url.trim();
    if (!url) continue;
    if (obj.label !== "discord" && !/^https?:\/\//i.test(url)) continue;
    out.push({ label: obj.label, url });
  }
  return out;
}

export function storedSocialLinks(raw: unknown): ProfileSocialLink[] {
  return normalizeSocialLinks(raw);
}
