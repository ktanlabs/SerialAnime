/** Saniye → "12:34" / "1:02:03" (oynatıcı ve ilerleme çubukları). */
export function fmtClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** 8.43 → "8,4" (Türkçe ondalık virgül). Puan yoksa "—". */
export function fmtScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return "—";
  return (score / 10).toFixed(1).replace(".", ",");
}

/** "2024-04-06" → "6 Nisan 2024"; geçersizse metni olduğu gibi döndürür. */
const MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

export function fmtDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1];
  if (!monthName) return value;
  return `${Number(day)} ${monthName} ${year}`;
}

const SEASON_TR: Record<string, string> = {
  WINTER: "Kış",
  SPRING: "İlkbahar",
  SUMMER: "Yaz",
  FALL: "Sonbahar",
};

export function fmtSeason(season: string | null, year: number | null): string | null {
  const name = season ? SEASON_TR[season] ?? season : null;
  if (name && year) return `${name} ${year}`;
  return name ?? (year ? String(year) : null);
}

/** "az önce" · "12 dk" · "3 sa" · "5 gün" · "12 Mar". */
export function fmtRelative(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "az önce";
  if (minutes < 60) return `${minutes} dk`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün`;
  return `${date.getDate()} ${MONTHS[date.getMonth()]?.slice(0, 3) ?? ""}`;
}

/** Bölüm sayısı/planı için kısa metin: "12 bölüm" · "devam ediyor". */
export function fmtEpisodes(count: number | null, status: string | null): string {
  if (count && count > 0) return `${count} bölüm`;
  if (status === "RELEASING") return "devam ediyor";
  if (status === "FINISHED") return "tamamlandı";
  return "bölüm bilgisi yok";
}

export const LIBRARY_STATUS_LABELS: Record<string, string> = {
  watching: "İzliyorum",
  completed: "Bitirdim",
  on_hold: "Beklemede",
  planned: "İzleyeceğim",
  dropped: "Bıraktım",
};

export function statusLabel(status: string | null | undefined): string {
  if (!status) return "Listeye ekle";
  return LIBRARY_STATUS_LABELS[status] ?? status;
}
