/**
 * Keşif, hero ve katalog kartları için saf yardımcı fonksiyonlar.
 * DOM veya veritabanı bağımlılığı yoktur; node:test ile doğrudan sınanabilir.
 */

const HTML_TAG_RE = /<[^>]*>/g;
const WHITESPACE_RE = /\s+/g;

export function stripHtmlSynopsis(input: string | null | undefined, maxLength = 190): string {
  if (!input) return "";
  const cleaned = input
    .replace(/<br\s*\/?>/gi, " ")
    .replace(HTML_TAG_RE, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(WHITESPACE_RE, " ")
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > Math.floor(maxLength * 0.6) ? lastSpace : maxLength;
  return `${sliced.slice(0, boundary).trimEnd()}…`;
}

export function formatScoreOutOfTen(score: number | null | undefined): string | null {
  if (typeof score !== "number" || !Number.isFinite(score) || score <= 0) return null;
  const normalized = score > 10 ? score / 10 : score;
  const clamped = Math.min(10, Math.max(0, normalized));
  return clamped.toFixed(1).replace(".", ",");
}

export function formatHeroMeta(parts: {
  year?: number | null;
  formatLabel?: string | null;
  episodes?: number | null;
}): string[] {
  const out: string[] = [];
  if (typeof parts.year === "number" && Number.isFinite(parts.year) && parts.year > 0) {
    out.push(String(parts.year));
  }
  if (parts.formatLabel && parts.formatLabel.trim()) {
    out.push(parts.formatLabel.trim());
  }
  if (typeof parts.episodes === "number" && Number.isFinite(parts.episodes) && parts.episodes > 0) {
    out.push(`${parts.episodes} bölüm`);
  }
  return out;
}

export function clampSlideIndex(index: number, length: number): number {
  if (!Number.isFinite(length) || length <= 0) return 0;
  const intIndex = Math.trunc(index);
  return ((intIndex % length) + length) % length;
}

export function nextSlideIndex(current: number, delta: number, length: number): number {
  if (!Number.isFinite(length) || length <= 0) return 0;
  return clampSlideIndex(current + delta, length);
}

export function dedupeById<T extends { id: number | string }>(items: readonly T[]): T[] {
  const seen = new Set<number | string>();
  const result: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}
