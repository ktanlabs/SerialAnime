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
