import { ilike, or, sql } from "drizzle-orm";
import { FOLD_FROM, FOLD_TO, escapeLikeText, foldSearchText, likePattern } from "@serialanime/shared";

import { anime } from "./schema";

/**
 * Anime başlığı araması — tek yer.
 *
 * `lower()` yerine doğrudan `translate` kullanılır: Türkçe `İ` harfinin küçültülmesi yerel ayara
 * göre birleşik nokta üretip eşleşmeyi bozuyordu; ASCII büyük/küçük harf farkını zaten `ilike`
 * kapatıyor. Kütüphane araması, genel arama ve `/anime?q=` aynı kuralı paylaşsın diye burada.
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
    ilike(foldedColumn(anime.displayTitle), pattern),
    ilike(foldedColumn(anime.titleRomaji), pattern),
    ilike(foldedColumn(anime.titleEnglish), pattern),
    ilike(foldedColumn(anime.titleNative), pattern),
  );
}

/**
 * Yazım hatası toleransı eşiği (`word_similarity`, 0–1).
 *
 * `similarity` yalnızca tüm metni karşılaştırdığı için uzun başlıklarda yazım hatasını kaçırıyordu:
 * "shingeky" ↔ "Shingeki no Kyojin" yalnızca 0,33 veriyordu. Ölçülen `word_similarity` değerleri:
 * shingeky 0,78 · kaguy 0,83 · "attak on titan" 0,72 · alakasız (naruto/sasuke) 0. Eşik 0,6:
 * gerçek yazım hatalarını yakalar, alakasız başlıkları getirmez.
 */
export const TITLE_SIMILARITY_THRESHOLD = 0.6;

function foldedWordSimilarity(column: TextColumn, foldedQuery: string) {
  return sql<number>`word_similarity(${foldedQuery}, lower(${foldedColumn(column)}))`;
}

/**
 * Dört başlık alanı arasındaki en yüksek kelime-benzerliği (0–1).
 * Sorgu katlanır ve küçük harfe çevrilir; böylece "Şingeky" ile "shingeky" aynı sonucu verir.
 */
export function animeTitleSimilarityScore(query: string) {
  const folded = foldSearchText(query).toLowerCase();
  return sql<number>`greatest(
    ${foldedWordSimilarity(anime.displayTitle, folded)},
    ${foldedWordSimilarity(anime.titleRomaji, folded)},
    ${foldedWordSimilarity(anime.titleEnglish, folded)},
    ${foldedWordSimilarity(anime.titleNative, folded)}
  )`;
}

/**
 * Yazım hatası toleranslı eşleşme koşulu. Yalnızca BİREBİR arama boş döndüğünde kullanılır:
 * doğru yazılmış sorguların sonuçlarını benzer başlıklarla kirletmemek için.
 */
export function animeTitleSimilarityCondition(query: string) {
  return sql`${animeTitleSimilarityScore(query)} > ${TITLE_SIMILARITY_THRESHOLD}`;
}

/** Aramayla başlayanları öne alan sıralama ifadesi (jokerler kaçırılmış, katlanmış önek). */
export function foldedTitlePrefixRank(query: string) {
  const prefix = `${escapeLikeText(foldSearchText(query))}%`;
  return sql`case when translate(${anime.displayTitle}, ${FOLD_FROM}, ${FOLD_TO}) ilike ${prefix} then 0 else 1 end`;
}
