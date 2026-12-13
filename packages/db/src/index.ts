export { db, schema } from "./client";
export {
  animeTitleSearchCondition,
  animeTitleSimilarityCondition,
  animeTitleSimilarityScore,
  foldedColumn,
  foldedTitlePrefixRank,
  TITLE_SIMILARITY_THRESHOLD,
} from "./search";
export type { PlayerCachedSource, ProviderEpisodeMatch } from "./schema/player";
// Sorgu yardımcıları tek yerden dışa açılır; uygulama doğrudan drizzle-orm'a bağımlı olmaz.
export { and, asc, count, desc, eq, gt, gte, ilike, inArray, isNotNull, isNull, lt, lte, ne, notInArray, or, sql } from "drizzle-orm";
