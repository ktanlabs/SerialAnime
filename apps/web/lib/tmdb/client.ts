import "server-only";

/**
 * TMDB istemcisi.
 *
 * İki anahtar biçimi desteklenir: v3 `TMDB_API_KEY` (sorgu parametresi) ve v4
 * `TMDB_ACCESS_TOKEN` (Bearer). Anahtar yoksa TMDB özellikleri sessizce kapanır; site
 * bölüm görselleri olmadan da çalışır (anime kapağına düşer).
 *
 * Ağ hatası ya da 5xx yukarı fırlatılmaz: istek `null` döner ve çağıran önbellekteki veriyi
 * kullanır. TMDB'nin geçici arızası sayfayı düşürmemeli.
 */

const API_KEY = process.env.TMDB_API_KEY?.trim() ?? "";
const ACCESS_TOKEN = process.env.TMDB_ACCESS_TOKEN?.trim() ?? "";
const BASE = "https://api.themoviedb.org/3";
/** Görsel tabanı anahtar gerektirmez; yalnızca dosya yolu TMDB'den gelir. */
export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export function tmdbConfigured(): boolean {
  return API_KEY !== "" || ACCESS_TOKEN !== "";
}

type Params = Record<string, string | number | undefined>;

export async function tmdbGet<T>(path: string, params: Params = {}): Promise<T | null> {
  if (!tmdbConfigured()) return null;

  const url = new URL(`${BASE}${path}`);
  url.searchParams.set("language", "tr-TR");
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  if (API_KEY) url.searchParams.set("api_key", API_KEY);

  try {
    const response = await fetch(url, {
      headers: ACCESS_TOKEN ? { authorization: `Bearer ${ACCESS_TOKEN}`, accept: "application/json" } : { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6_000),
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        console.error("[tmdb] anahtar reddedildi — TMDB_API_KEY / TMDB_ACCESS_TOKEN geçersiz");
      }
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/** `still_path` → gösterilebilir adres. Yol yoksa null. */
export function tmdbImage(path: string | null | undefined, size: "w300" | "w780" | "original" = "w300"): string | null {
  if (!path) return null;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${clean}`;
}
