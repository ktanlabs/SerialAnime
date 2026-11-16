import type { AnimeFormat, AnimeStatus, Season } from "./types";

export const FORMAT_LABELS: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "Kısa TV",
  MOVIE: "Film",
  OVA: "OVA",
  ONA: "ONA",
  SPECIAL: "Özel",
  MUSIC: "Müzik",
};

export const STATUS_LABELS: Record<string, string> = {
  FINISHED: "Tamamlandı",
  RELEASING: "Yayında",
  ONGOING: "Yayında",
  UPCOMING: "Yakında",
  NOT_YET_RELEASED: "Yakında",
  CANCELLED: "İptal",
  HIATUS: "Arada",
  UNKNOWN: "Bilinmiyor",
};

export const SEASON_LABELS: Record<Season, string> = {
  WINTER: "Kış",
  SPRING: "İlkbahar",
  SUMMER: "Yaz",
  FALL: "Sonbahar",
};

export const SEASON_ORDER: Season[] = ["WINTER", "SPRING", "SUMMER", "FALL"];

export function formatLabel(format: string | null | undefined): string {
  return format ? (FORMAT_LABELS[format] ?? format) : "—";
}

export function statusLabel(status: string | null | undefined): string {
  return status ? (STATUS_LABELS[status] ?? status) : "Bilinmiyor";
}

export function releaseLine(item: { year: number | null; season: Season | null; format: AnimeFormat | null }): string {
  const season = item.season ? SEASON_LABELS[item.season] : null;
  const parts = [season, item.year ? String(item.year) : null, item.format ? formatLabel(item.format) : null];
  return parts.filter(Boolean).join(" · ") || "Tarih yok";
}

export function runtimeLine(episodes: number | null, durationMin: number | null): string {
  if (!episodes) return durationMin ? `${durationMin} dk` : "Bölüm bilgisi yok";
  if (!durationMin) return `${episodes} bölüm`;
  const total = episodes * durationMin;
  return `${episodes} bölüm · ${formatDuration(total)}`;
}

export function formatDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "0 dk";
  const minutes = Math.round(totalMinutes);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days > 0) return `${days} gün ${hours} sa`;
  if (hours > 0) return rest > 0 ? `${hours} sa ${rest} dk` : `${hours} sa`;
  return `${rest} dk`;
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}

export function formatScore(score: number | null): string {
  if (score === null || !Number.isFinite(score)) return "—";
  return score.toFixed(2).replace(/\.?0+$/, "");
}

export function relativeTime(timestamp: number, now = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "az önce";
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} hafta önce`;
  return new Date(timestamp).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
}

const TURKISH_FOLD: Record<string, string> = {
  ı: "i",
  İ: "i",
  ş: "s",
  Ş: "s",
  ğ: "g",
  Ğ: "g",
  ü: "u",
  Ü: "u",
  ö: "o",
  Ö: "o",
  ç: "c",
  Ç: "c",
  â: "a",
  î: "i",
  û: "u",
};

/** Türkçe küçük harf + aksan katlama: "Frieren" araması "SOUSOU NO FRIEREN"i bulur. */
export function fold(value: string): string {
  return value
    .replace(/[ıİşŞğĞüÜöÖçÇâîû]/g, (char) => TURKISH_FOLD[char] ?? char)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
