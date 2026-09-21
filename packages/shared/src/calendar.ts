export interface AiringEntry {
  animeId: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  episode: number;
  /** ISO 8601 (UTC). */
  airingAt: string;
}

/** Bir anın, verilen saat diliminde hangi takvim gününe düştüğünü "YYYY-AA-GG" olarak verir. */
export function localDayKey(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function formatLocalTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export interface AiringDay {
  dayKey: string;
  entries: AiringEntry[];
}

/** Yayınları kullanıcının yerel gününe göre gruplar (gece yarısını geçen yayınlar sonraki güne düşer). */
export function groupAiringByLocalDay(entries: readonly AiringEntry[], timeZone: string): AiringDay[] {
  const sorted = [...entries].sort((a, b) => Date.parse(a.airingAt) - Date.parse(b.airingAt));
  const days = new Map<string, AiringEntry[]>();

  for (const entry of sorted) {
    const key = localDayKey(entry.airingAt, timeZone);
    const bucket = days.get(key);
    if (bucket) bucket.push(entry);
    else days.set(key, [entry]);
  }

  return [...days.entries()].map(([dayKey, dayEntries]) => ({ dayKey, entries: dayEntries }));
}
