import { FORMAT_LABELS, type AnimeSeason } from "./catalog";

/**
 * Anime listesi sayfasının (/anime) süzgeçleri: adres parametreleri → doğrulanmış süzgeç (saf, testli).
 * Her değer bir izin listesiyle denetlenir; sorguya yalnızca doğrulanmış değerler girer.
 */
export const BROWSE_PAGE_SIZE = 24;
export const BROWSE_MAX_PAGE = 200;
export const BROWSE_MIN_YEAR = 1960;
/** Başlık araması üst sınırı: daha uzun girdi kırpılır, sorguya sınırsız metin girmez. */
export const BROWSE_QUERY_MAX = 60;

export const BROWSE_SORTS = ["popularity", "score", "newest"] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];
export const BROWSE_SORT_LABELS: Record<BrowseSort, string> = {
  popularity: "Popüler",
  score: "Puana göre",
  newest: "En yeni",
};

/** AniList türleri → Türkçe. `Hentai` burada YOK: yalnızca yetişkin izleyiciye gösterilir (`ADULT_GENRE`). */
export const GENRE_LABELS: Record<string, string> = {
  Action: "Aksiyon",
  Adventure: "Macera",
  Comedy: "Komedi",
  Drama: "Dram",
  Ecchi: "Ecchi",
  Fantasy: "Fantastik",
  Horror: "Korku",
  "Mahou Shoujo": "Büyülü kız",
  Mecha: "Mecha",
  Music: "Müzik",
  Mystery: "Gizem",
  Psychological: "Psikolojik",
  Romance: "Romantik",
  "Sci-Fi": "Bilim kurgu",
  "Slice of Life": "Günlük yaşam",
  Sports: "Spor",
  Supernatural: "Doğaüstü",
  Thriller: "Gerilim",
};
export const ADULT_GENRE = "Hentai";

const SEASONS: readonly AnimeSeason[] = ["WINTER", "SPRING", "SUMMER", "FALL"];

export interface BrowseFilters {
  /** Başlıkta arama (`?q=`); boşsa null. Türkçe karakter ve harf durumundan bağımsız eşleşir. */
  q: string | null;
  genre: string | null;
  season: AnimeSeason | null;
  year: number | null;
  format: string | null;
  sort: BrowseSort;
  page: number;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function integerIn(value: string | undefined, min: number, max: number): number | null {
  if (value === undefined || !/^\d{1,4}$/.test(value)) return null;
  const n = Number(value);
  return n >= min && n <= max ? n : null;
}

export function parseBrowseFilters(params: RawParams, currentYear: number): BrowseFilters {
  const q = first(params.q)?.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, BROWSE_QUERY_MAX);
  const genre = first(params.tur);
  const season = first(params.sezon);
  const format = first(params.bicim);
  const sort = first(params.sirala);

  return {
    q: q ? q : null,
    genre: genre !== undefined && (Object.hasOwn(GENRE_LABELS, genre) || genre === ADULT_GENRE) ? genre : null,
    season: SEASONS.find((candidate) => candidate === season) ?? null,
    year: integerIn(first(params.yil), BROWSE_MIN_YEAR, currentYear + 2),
    format: format !== undefined && Object.hasOwn(FORMAT_LABELS, format) ? format : null,
    sort: BROWSE_SORTS.find((candidate) => candidate === sort) ?? "popularity",
    page: integerIn(first(params.sayfa), 1, BROWSE_MAX_PAGE) ?? 1,
  };
}

/** Süzgeçleri adres sorgusuna çevirir (varsayılanlar yazılmaz). `page` verilirse sayfayı ezer. */
export function browseQueryString(filters: BrowseFilters, page: number = filters.page): string {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.genre) query.set("tur", filters.genre);
  if (filters.season) query.set("sezon", filters.season);
  if (filters.year) query.set("yil", String(filters.year));
  if (filters.format) query.set("bicim", filters.format);
  if (filters.sort !== "popularity") query.set("sirala", filters.sort);
  if (page > 1) query.set("sayfa", String(page));
  const text = query.toString();
  return text === "" ? "" : `?${text}`;
}

export function hasBrowseFilters(filters: BrowseFilters): boolean {
  return (
    filters.q !== null ||
    filters.genre !== null ||
    filters.season !== null ||
    filters.year !== null ||
    filters.format !== null ||
    filters.sort !== "popularity" ||
    filters.page > 1
  );
}
