/**
 * Bölümleri görüntüleme gruplarına ayırır.
 *
 * Katalogda bölüm başına sezon bilgisi tutulmuyor; AniList yalnızca toplam bölüm sayısını veriyor.
 * Bu yüzden gruplar sezon değil **yayın bloğu**dur (cour): 13 bölümlük bloklar `Bölüm 1–13`,
 * `Bölüm 14–26` diye etiketlenir. Etiketin "sezon" dememesi bilinçli: 24 bölümlük tek sezonluk
 * bir yapımda "2. sezon" yazmak yanlış bilgi olurdu. Blok içindeki bölüm sayısı
 * `EPISODES_PER_PAGE` ile sınırlanır; uzun bloklarda sayfa numaraları (`1–30`, `31–60`) çıkar.
 * Bölüm bilgisi olmayan kayıtlarda boş dizi döner.
 */

/** Bir yayın bloğunun (cour) bölüm sayısı. */
export const EPISODES_PER_BLOCK = 13;

/** Tek ekranda gösterilecek en fazla bölüm düğmesi. */
export const EPISODES_PER_PAGE = 30;

export interface EpisodeGroup {
  /** Seçicide görünen ad: "Bölüm 1–13". */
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

  const blocks = chunk(episodes, EPISODES_PER_BLOCK);
  return blocks.map((blockEpisodes) => ({
    label: `Bölüm ${rangeLabel(blockEpisodes)}`,
    episodes: blockEpisodes,
    pages: chunk(blockEpisodes, EPISODES_PER_PAGE).map((pageEpisodes) => ({
      label: rangeLabel(pageEpisodes),
      episodes: pageEpisodes,
    })),
  }));
}
