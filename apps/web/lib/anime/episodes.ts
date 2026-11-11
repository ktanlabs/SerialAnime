/**
 * Bölümleri görüntüleme gruplarına ayırır.
 *
 * Katalogda bölüm başına sezon bilgisi tutulmuyor; AniList yalnızca toplam bölüm sayısını veriyor.
 * Bu yüzden yayın blokları (cour) temel alınır: 13 bölümlük bloklar "1. sezon, 2. sezon…" olarak
 * etiketlenir. Blok içindeki bölüm sayısı `EPISODES_PER_PAGE` ile sınırlanır; uzun sezonlarda
 * sayfa numaraları (`1–30`, `31–60`) çıkar. Bölüm bilgisi olmayan kayıtlarda boş dizi döner.
 */

/** Bir sezonun (cour) bölüm sayısı. */
export const EPISODES_PER_SEASON = 13;

/** Tek ekranda gösterilecek en fazla bölüm düğmesi. */
export const EPISODES_PER_PAGE = 30;

export interface EpisodeGroup {
  /** Sekmede görünen ad: "1. sezon". */
  label: string;
  /** Bu sezonun tüm bölüm numaraları (sıralı). */
  episodes: number[];
  /** `episodes` içindeki sayfa dilimleri; her biri en fazla `EPISODES_PER_PAGE` öğe. */
  pages: EpisodePage[];
}

export interface EpisodePage {
  /** Sayfa düğmesinde görünen aralık: "1–30". */
  label: string;
  episodes: number[];
}

/** `[1..n] → [[1..30],[31..60]]` */
function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
}

function rangeLabel(episodes: number[]): string {
  const first = episodes[0];
  const last = episodes[episodes.length - 1];
  if (first === undefined || last === undefined) return "";
  return first === last ? String(first) : `${first}–${last}`;
}

export function groupEpisodesBySeason(episodes: number[]): EpisodeGroup[] {
  if (episodes.length === 0) return [];

  const seasons = chunk(episodes, EPISODES_PER_SEASON);
  return seasons.map((seasonEpisodes, index) => ({
    label: `${index + 1}. sezon`,
    episodes: seasonEpisodes,
    pages: chunk(seasonEpisodes, EPISODES_PER_PAGE).map((pageEpisodes) => ({
      label: rangeLabel(pageEpisodes),
      episodes: pageEpisodes,
    })),
  }));
}
