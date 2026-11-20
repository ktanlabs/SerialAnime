import { ilike, or, schema, sql } from "@serialanime/db";

import { FOLD_FROM, FOLD_TO, escapeLikeText, foldSearchText, likePattern } from "@/lib/library/search-fold";

/**
 * Anime başlığı araması — tek yer.
 *
 * `lower()` yerine doğrudan `translate` kullanılır: Türkçe `İ` harfinin küçültülmesi yerel ayara
 * göre birleşik nokta üretip eşleşmeyi bozuyordu; ASCII büyük/küçük harf farkını zaten `ilike`
 * kapatıyor. Kütüphane araması ile genel arama aynı kuralı paylaşsın diye burada toplandı.
 */

type TextColumn = Parameters<typeof ilike>[0];

/** Sütunun arama biçimi: `Şingeki` → `Singeki` (SQL içinde, satır başına). */
export function foldedColumn(column: TextColumn) {
  return sql`translate(${column}, ${FOLD_FROM}, ${FOLD_TO})`;
}

/**
 * Başlık araması koşulu: görünen/romaji/İngilizce/özgün başlıkların herhangi biri eşleşirse.
 * Türkçe karakterden ve büyük/küçük harften bağımsızdır.
 */
export function animeTitleSearchCondition(query: string) {
  const pattern = likePattern(foldSearchText(query));
  return or(
    ilike(foldedColumn(schema.anime.displayTitle), pattern),
    ilike(foldedColumn(schema.anime.titleRomaji), pattern),
    ilike(foldedColumn(schema.anime.titleEnglish), pattern),
    ilike(foldedColumn(schema.anime.titleNative), pattern),
  );
}

/** Aramayla başlayanları öne alan sıralama ifadesi (jokerler kaçırılmış, katlanmış önek). */
export function foldedTitlePrefixRank(query: string) {
  const prefix = `${escapeLikeText(foldSearchText(query))}%`;
  return sql`case when translate(${schema.anime.displayTitle}, ${FOLD_FROM}, ${FOLD_TO}) ilike ${prefix} then 0 else 1 end`;
}
