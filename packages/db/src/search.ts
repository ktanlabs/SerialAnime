import { ilike, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { likePattern } from "@serialanime/shared";
import { anime } from "./schema/catalog";

const FOLD_FROM = "ÇĞİÖŞÜçğıöşüâîûÂÎÛ";
const FOLD_TO = "CGIOSUcgiosuaiuAIU";

export const TITLE_SIMILARITY_THRESHOLD = 0.28;

export function foldedColumn(column: AnyColumn): SQL<string> {
  return sql<string>`translate(${column}, ${FOLD_FROM}, ${FOLD_TO})`;
}

export function foldSearchText(value: string): string {
  return value
    .replace(/Ç/g, "C")
    .replace(/Ğ/g, "G")
    .replace(/İ/g, "I")
    .replace(/Ö/g, "O")
    .replace(/Ş/g, "S")
    .replace(/Ü/g, "U")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u")
    .replace(/Â/g, "A")
    .replace(/Î/g, "I")
    .replace(/Û/g, "U")
    .trim();
}

export function animeTitleSearchCondition(query: string): SQL | undefined {
  const folded = foldSearchText(query);
  if (!folded) return undefined;
  const pattern = likePattern(folded);
  return or(
    ilike(foldedColumn(anime.displayTitle), pattern),
    ilike(foldedColumn(anime.titleRomaji), pattern),
    ilike(foldedColumn(anime.titleEnglish), pattern),
    ilike(foldedColumn(anime.titleNative), pattern),
  );
}

export function foldedTitlePrefixRank(query: string): SQL<number> {
  const folded = foldSearchText(query);
  const prefix = `${folded.replace(/[%_\\]/g, "\\$&")}%`;
  return sql<number>`case
    when lower(${foldedColumn(anime.displayTitle)}) like lower(${prefix}) then 0
    when lower(${foldedColumn(anime.titleRomaji)}) like lower(${prefix}) then 1
    when lower(${foldedColumn(anime.titleEnglish)}) like lower(${prefix}) then 2
    else 3
  end`;
}

export function animeTitleSimilarityCondition(query: string): SQL {
  const folded = foldSearchText(query);
  return sql`greatest(
    similarity(${foldedColumn(anime.displayTitle)}, ${folded}),
    similarity(coalesce(${foldedColumn(anime.titleRomaji)}, ''), ${folded}),
    similarity(coalesce(${foldedColumn(anime.titleEnglish)}, ''), ${folded})
  ) >= ${TITLE_SIMILARITY_THRESHOLD}`;
}

export function animeTitleSimilarityScore(query: string): SQL<number> {
  const folded = foldSearchText(query);
  return sql<number>`greatest(
    similarity(${foldedColumn(anime.displayTitle)}, ${folded}),
    similarity(coalesce(${foldedColumn(anime.titleRomaji)}, ''), ${folded}),
    similarity(coalesce(${foldedColumn(anime.titleEnglish)}, ''), ${folded})
  )`;
}
