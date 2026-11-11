/**
 * AniList GraphQL sorguları. Alan adları resmi şemaya göre yazıldı (docs.anilist.co);
 * değişiklik şüphesinde https://anilist.co/graphiql üzerinde deneyin.
 */

const MEDIA_FIELDS = /* GraphQL */ `
  fragment MediaFields on Media {
    id
    idMal
    title { romaji english native }
    format
    status
    episodes
    duration
    season
    seasonYear
    startDate { year month day }
    endDate { year month day }
    genres
    averageScore
    popularity
    trending
    isAdult
    description(asHtml: false)
    coverImage { extraLarge large color }
    bannerImage
    trailer { id site }
    studios { edges { isMain node { id name isAnimationStudio } } }
    nextAiringEpisode { airingAt episode }
  }
`;

export const MEDIA_PAGE_QUERY = /* GraphQL */ `
  ${MEDIA_FIELDS}
  query ($page: Int, $perPage: Int, $sort: [MediaSort], $season: MediaSeason, $seasonYear: Int, $isAdult: Boolean) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { hasNextPage }
      media(type: ANIME, sort: $sort, season: $season, seasonYear: $seasonYear, isAdult: $isAdult) {
        ...MediaFields
      }
    }
  }
`;

/** MAL kimlikleriyle toplu arama (MAL listesi içe aktarma). `$ids` en fazla 50 öğe. */
export const MEDIA_BY_MAL_QUERY = /* GraphQL */ `
  ${MEDIA_FIELDS}
  query ($ids: [Int], $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(idMal_in: $ids, type: ANIME) {
        ...MediaFields
      }
    }
  }
`;

/** AniList kimlikleriyle toplu arama (arşiv künyesini AniList verisiyle doldurma). `$ids` en fazla 50 öğe. */
export const MEDIA_BY_ID_QUERY = /* GraphQL */ `
  ${MEDIA_FIELDS}
  query ($ids: [Int], $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(id_in: $ids, type: ANIME) {
        ...MediaFields
      }
    }
  }
`;

/** Başlığa göre arama (yönetim panelinden tek kayıt ekleme). `$search` boş olamaz. */
export const MEDIA_SEARCH_QUERY = /* GraphQL */ `
  ${MEDIA_FIELDS}
  query ($search: String, $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
        ...MediaFields
      }
    }
  }
`;

export const AIRING_PAGE_QUERY = /* GraphQL */ `
  ${MEDIA_FIELDS}
  query ($page: Int, $perPage: Int, $from: Int, $to: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { hasNextPage }
      airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
        id
        airingAt
        episode
        media { ...MediaFields }
      }
    }
  }
`;
