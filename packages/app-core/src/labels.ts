import type { LibraryStatus } from "./dto";

/** Site ile aynı AniList tür adları (API bu değerleri bekler). */
export const GENRES: { value: string; label: string }[] = [
  { value: "Action", label: "Aksiyon" },
  { value: "Adventure", label: "Macera" },
  { value: "Comedy", label: "Komedi" },
  { value: "Drama", label: "Dram" },
  { value: "Fantasy", label: "Fantastik" },
  { value: "Romance", label: "Romantik" },
  { value: "Sci-Fi", label: "Bilim kurgu" },
  { value: "Slice of Life", label: "Günlük yaşam" },
  { value: "Supernatural", label: "Doğaüstü" },
  { value: "Mystery", label: "Gizem" },
  { value: "Sports", label: "Spor" },
  { value: "Mecha", label: "Mecha" },
];

export const FORMAT_OPTIONS: { value: string; label: string }[] = [
  { value: "TV", label: "TV" },
  { value: "MOVIE", label: "Film" },
  { value: "OVA", label: "OVA" },
  { value: "ONA", label: "ONA" },
  { value: "SPECIAL", label: "Özel" },
  { value: "TV_SHORT", label: "Kısa TV" },
];

export const SEASON_OPTIONS: { value: string; label: string }[] = [
  { value: "WINTER", label: "Kış" },
  { value: "SPRING", label: "İlkbahar" },
  { value: "SUMMER", label: "Yaz" },
  { value: "FALL", label: "Sonbahar" },
];

export const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "popularity", label: "Popüler" },
  { value: "score", label: "Puan" },
  { value: "newest", label: "En yeni" },
];

export const LIBRARY_FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "Hepsi" },
  { value: "watching", label: "İzliyorum" },
  { value: "completed", label: "Bitirdim" },
  { value: "planned", label: "Planladım" },
  { value: "paused", label: "Ara verdim" },
  { value: "dropped", label: "Bıraktım" },
  { value: "liked", label: "Beğendiklerim" },
  { value: "saved", label: "Kaydedilenler" },
];

/** Sezon adını Türkçeye çevirir (format.ts'teki `releaseLine` ile aynı sözlük). */
export function seasonLabel(value: string | null | undefined): string {
  if (!value) return "";
  return SEASON_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function genreLabels(values: string[]): string[] {
  return values.map((value) => GENRES.find((genre) => genre.value === value)?.label ?? value);
}

export const LIBRARY_STATUS_LABEL: Record<LibraryStatus, string> = {
  watching: "İzliyorum",
  completed: "Bitirdim",
  planned: "Planladım",
  paused: "Ara verdim",
  dropped: "Bıraktım",
};
