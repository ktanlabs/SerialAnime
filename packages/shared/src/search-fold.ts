/**
 * Arama metni katlama: Türkçe/aksanlı harfleri ASCII karşılığına indirger.
 *
 * Saf ve bağımlılıksız: hem sunucu sorguları (`@serialanime/db`) hem de istemci tarafı
 * kullanabilir. SQL tarafında `translate()` karakter bazında çalıştığı için eşleme tek
 * tablodan üretilir; kaynak ve hedef dizelerin sırası bozulamaz.
 */

/** Harf → arama karşılığı. */
export const FOLD_MAP: Readonly<Record<string, string>> = {
  Ç: "C",
  Ğ: "G",
  İ: "I",
  Ö: "O",
  Ş: "S",
  Ü: "U",
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
  â: "a",
  î: "i",
  û: "u",
  Â: "A",
  Î: "I",
  Û: "U",
};

/** `translate()` için kaynak dize. Hedef dizeyle aynı uzunlukta ve aynı sırada. */
export const FOLD_FROM = Object.keys(FOLD_MAP).join("");
export const FOLD_TO = Object.values(FOLD_MAP).join("");

/** Sorgudaki harfleri arama biçimine çevirir: "Şingeki" → "Singeki" (harf durumunu `ilike` eşitler). */
export function foldSearchText(value: string): string {
  let out = "";
  for (const character of value) out += FOLD_MAP[character] ?? character;
  return out;
}

/** `%`, `_` ve `\` kullanıcı girdisinde joker olarak çalışmasın. */
export function escapeLikeText(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** `ilike` için "içerir" deseni. */
export function likePattern(value: string): string {
  return `%${escapeLikeText(value)}%`;
}

/** Arama sorgusunun üst sınırı (karakter). `/anime?q=` ile aynı sınır. */
export const SEARCH_QUERY_MAX = 60;

/**
 * Kullanıcı sorgusunu normalize eder: NFKC (tam genişlik/uyumluluk biçimleri ASCII'ye iner),
 * çoklu boşluk tek boşluk, baş/son boşluk atılır, sorgu `SEARCH_QUERY_MAX` ile kırpılır.
 * Kırpma Türkçe karakteri ikiye bölmesin diye kod noktası bazında yapılır.
 */
export function normalizeSearchQuery(input: string): string {
  const collapsed = input.normalize("NFKC").replace(/\s+/g, " ").trim();
  return [...collapsed].slice(0, SEARCH_QUERY_MAX).join("").trim();
}
