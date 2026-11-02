import { parseAnimeSlugId } from "./catalog";

/**
 * DMCA talebindeki "ihlal eden adres" metninden, bu sitedeki hedefleri çıkarır (saf, testli).
 * Üç tür hedef bulunur:
 *  - bölüm sayfası:  /anime/<slug>/bolum/<n>   → yalnızca o bölümün kaynakları
 *  - anime sayfası:  /anime/<slug>             → o animenin tüm kaynakları
 *  - video adresi:   herhangi bir http(s) adres → adresi birebir aynı olan kaynak
 * Başka bir sitenin `/anime/…` adresi (ör. hak sahibinin kendi sitesi) site adresi eşleşmedikçe SAYILMAZ;
 * yanlış içeriği kapatmamak için eşleşmeyen her şey yok sayılır ve moderatör elle karar verir.
 */
export interface DmcaTargets {
  episodes: { anilistId: number; episode: number }[];
  animes: number[];
  urls: string[];
}

const TOKEN_SPLIT = /[\s,;]+/;
const TRAILING_PUNCTUATION = /[).\]>"']+$/;
const PAGE_PATH = /^\/anime\/([^/]+)(?:\/bolum\/(\d{1,4}))?\/?$/;

export function extractDmcaTargets(text: string, siteHost: string): DmcaTargets {
  const episodes = new Map<string, { anilistId: number; episode: number }>();
  const animes = new Set<number>();
  const urls = new Set<string>();

  for (const raw of text.split(TOKEN_SPLIT)) {
    const token = raw.replace(TRAILING_PUNCTUATION, "").replace(/^[(<["']+/, "");
    if (token === "") continue;

    const absolute = /^https?:\/\//i.test(token);
    let url: URL;
    try {
      url = new URL(token, "https://adres.yok");
    } catch {
      continue;
    }
    if (!absolute && !token.startsWith("/")) continue;

    if (absolute) urls.add(url.toString() === token ? token : url.toString());

    const hostMatches = !absolute || url.host.toLowerCase() === siteHost.toLowerCase();
    if (!hostMatches) continue;

    const match = PAGE_PATH.exec(decodeURI(url.pathname));
    const slug = match?.[1];
    if (!slug) continue;
    const anilistId = parseAnimeSlugId(slug);
    if (anilistId === null) continue;

    const episode = match[2] ? Number(match[2]) : null;
    if (episode === null) animes.add(anilistId);
    else episodes.set(`${anilistId}:${episode}`, { anilistId, episode });
  }

  return { episodes: [...episodes.values()], animes: [...animes], urls: [...urls] };
}

export function hasDmcaTargets(targets: DmcaTargets): boolean {
  return targets.episodes.length > 0 || targets.animes.length > 0 || targets.urls.length > 0;
}
