/**
 * Türkçe/aksanlı harflerin arama karşılığı.
 *
 * `server-only` içermez: SQL üreten taraf (`library.ts`) bu yardımcıları kullanır, birim testleri
 * de doğrudan bu modülü içe aktarır. Veritabanı olmadan doğrulanabilen tek parça burası.
 */

/** Harf → arama karşılığı. Eşleme tek tabloda tutulur; iki paralel dizi kayması imkânsız. */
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

/**
 * `translate()` karakter bazında çalışır: kaynak ve hedef dizeler aynı uzunlukta ve aynı sırada
 * olmak zorunda. Dizeler tablodan üretildiği için sıra garantidir.
 */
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
