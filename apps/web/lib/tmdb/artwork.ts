import "server-only";

import { unstable_cache } from "next/cache";
import { tmdbConfigured, tmdbGet, tmdbImage } from "@/lib/tmdb/client";

/**
 * TMDB künye görselleri.
 *
 * Yayın ekranlarında başlık yazıyla değil yapımın kendi logosuyla gösterilir.
 * TMDB'de logo `images` uç noktasından gelir; Türkçe logo varsa o, yoksa İngilizce
 * olan seçilir. Özet de Türkçe istenir; böylece AniList'in İngilizce metni yerine
 * yerelleştirilmiş açıklama gösterilebilir.
 *
 * Anahtar yoksa ya da TMDB yanıt vermezse boş sonuç döner: sayfa başlık metnine
 * düşer, hata yüzeye çıkmaz. Sonuç bir hafta önbellekte tutulur.
 */

export interface TitleArtwork {
  logoUrl: string | null;
  overviewTr: string | null;
}

export interface TitleArtworkInput {
  title: string;
  year?: number | null;
  kind?: "tv" | "movie";
}

interface SearchResult {
  id: number;
  name?: string;
  title?: string;
  original_name?: string;
  original_title?: string;
  first_air_date?: string;
  release_date?: string;
}

interface SearchResponse {
  results?: SearchResult[];
}

interface Logo {
  file_path?: string;
  iso_639_1?: string | null;
  vote_average?: number;
  aspect_ratio?: number;
}

interface DetailResponse {
  overview?: string;
  name?: string;
  title?: string;
}

interface ImagesResponse {
  logos?: Logo[];
}

const EMPTY: TitleArtwork = { logoUrl: null, overviewTr: null };

/** Karşılaştırma için başlığı sadeleştirir: noktalama, sezon eki ve fazla boşluk gider. */
function normalize(value: string): string {
  return value
    .toLocaleLowerCase("tr")
    .replace(/\b(season|sezon)\s*\d+\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

async function resolveTitleId(input: TitleArtworkInput): Promise<{ kind: "tv" | "movie"; id: number } | null> {
  const query = input.title.trim();
  if (!query) return null;
  const wanted = normalize(query);
  const kinds: ("tv" | "movie")[] = input.kind === "movie" ? ["movie", "tv"] : ["tv", "movie"];

  for (const kind of kinds) {
    const response = await tmdbGet<SearchResponse>(`/search/${kind}`, {
      query,
      ...(input.year ? { [kind === "tv" ? "first_air_date_year" : "year"]: input.year } : {}),
    });
    const results = response?.results ?? [];
    if (results.length === 0) continue;

    const nameOf = (item: SearchResult) => item.name ?? item.title ?? item.original_name ?? item.original_title ?? "";

    const exact = results.find((item) => normalize(nameOf(item)) === wanted);
    const chosen = exact ?? results[0];
    if (!chosen) continue;

    // Yıl tutmuyorsa yanlış yapımın logosunu göstermemek için vazgeç.
    const year = Number((chosen.first_air_date ?? chosen.release_date ?? "").slice(0, 4)) || null;
    if (!exact && input.year && year && Math.abs(year - input.year) > 1) continue;

    return { kind, id: chosen.id };
  }

  return null;
}

/** Logoyu dil tercihine göre seçer: Türkçe → İngilizce → dilsiz. */
function pickLogo(images: ImagesResponse | null): string | null {
  const logos = (images?.logos ?? []).filter((logo) => Boolean(logo.file_path));
  if (logos.length === 0) return null;

  const byLanguage = (lang: string | null) => logos.filter((logo) => (logo.iso_639_1 ?? null) === lang);
  const candidates = [byLanguage("tr"), byLanguage("en"), byLanguage(null)].find((group) => group.length > 0) ?? [];

  const best = [...candidates].sort((a, b) => {
    // Geniş (yatay) logolar ekran başlığına oturur; kare işaretler tercih edilmez.
    const ratio = (logo: Logo) => ((logo.aspect_ratio ?? 0) >= 1.8 ? 2 : 0);
    return ratio(b) + (b.vote_average ?? 0) - (ratio(a) + (a.vote_average ?? 0));
  })[0];

  return best?.file_path ? tmdbImage(best.file_path, "w780") : null;
}

async function loadArtwork(input: TitleArtworkInput): Promise<TitleArtwork> {
  if (!tmdbConfigured()) return EMPTY;

  const match = await resolveTitleId(input);
  if (!match) return EMPTY;

  const [detail, images] = await Promise.all([
    tmdbGet<DetailResponse>(`/${match.kind}/${match.id}`),
    tmdbGet<ImagesResponse>(`/${match.kind}/${match.id}/images`, { include_image_language: "tr,en,null" }),
  ]);

  const overview = detail?.overview?.replace(/\s+/g, " ").trim() ?? "";
  return {
    logoUrl: pickLogo(images),
    // Çok kısa metin TMDB'de çeviri yerine boş yer tutucudur; gösterme.
    overviewTr: overview.length > 40 ? overview : null,
  };
}

export const getTitleArtwork = unstable_cache(loadArtwork, ["serialanime-tmdb-title-artwork-v1"], {
  revalidate: 7 * 24 * 60 * 60,
});
