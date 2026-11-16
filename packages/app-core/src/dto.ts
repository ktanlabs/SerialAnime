/** Sunucu DTO'ları — `apps/web/app/api/app/*` ve mevcut site uçlarının döndürdüğü yapılar. */

export type LibraryStatus = "watching" | "completed" | "planned" | "paused" | "dropped";

export interface Card {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  format: string | null;
  episodes: number | null;
  seasonYear: number | null;
  averageScore: number | null;
}

export interface SpotlightItem extends Card {
  bannerUrl: string | null;
  synopsis: string | null;
  genres: string[];
  status: string | null;
  durationMin: number | null;
}

export interface ContinueItem {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  episodeNumber: number;
  positionSec: number;
  durationSec: number;
  percent: number;
}

export interface PostAuthor {
  id: string;
  username: string | null;
  name: string;
  image: string | null;
}

export interface EmbeddedPost {
  id: string;
  author: PostAuthor;
  body: string;
  createdAt: string;
}

export interface PostDto {
  id: string;
  author: PostAuthor;
  body: string;
  parentId: string | null;
  createdAt: string;
  editedAt: string | null;
  liked: boolean;
  bookmarked: boolean;
  reposted: boolean;
  likeCount: number;
  replyCount: number;
  repostCount: number;
  repostOf: EmbeddedPost | null;
  quoteOf: EmbeddedPost | null;
}

export interface TimelinePage {
  posts: PostDto[];
  nextCursor: string | null;
}

export interface BootstrapUser {
  id: string;
  username: string | null;
  name: string;
  image: string | null;
  isPrivate: boolean;
  muted: boolean;
  ageBracket: string;
  adultContentEnabled: boolean;
}

export interface Bootstrap {
  user: BootstrapUser | null;
  unreadCount: number;
  permissions: string[];
  features: { postsEnabled: boolean; signupsEnabled: boolean };
  serverTime: string;
}

export interface Announcement {
  title?: string;
  body?: string;
  [key: string]: unknown;
}

export interface HomeFeed {
  greeting: string | null;
  season: { season: string; year: number };
  spotlight: SpotlightItem[];
  trending: Card[];
  newest: Card[];
  seasonItems: Card[];
  continueWatching: ContinueItem[];
  posts: PostDto[];
  announcement: Announcement | null;
}

export interface CatalogResponse {
  mode: "browse" | "search";
  items: Card[];
  hasMore: boolean;
  page: number;
  query?: string;
  filters?: {
    genre: string | null;
    season: string | null;
    year: number | null;
    format: string | null;
    sort: string;
    page: number;
  };
}

export interface LibraryEntryDto {
  status: LibraryStatus | null;
  episodesWatched: number;
  rating: number | null;
  liked: boolean;
  saved: boolean;
}

export interface LibraryListItem extends Card {
  status: LibraryStatus | null;
  episodesWatched: number;
  rating: number | null;
}

export interface ListSummary {
  id: number;
  name: string;
  visibility: string;
  itemCount: number;
}

export interface LibraryResponse {
  filter: string;
  items: LibraryListItem[];
  continueWatching: ContinueItem[];
  lists: ListSummary[];
}

export interface CommunityStats {
  ratingAverage: number | null;
  ratingCount: number;
  likeCount: number;
  saveCount: number;
}

export interface AnimeDetail {
  ageRestricted: boolean;
  signedIn?: boolean;
  anime: {
    id: number;
    slug: string;
    title: string;
    titleRomaji?: string | null;
    titleEnglish?: string | null;
    titleNative?: string | null;
    coverUrl: string | null;
    coverColor: string | null;
    bannerUrl: string | null;
    synopsis: string | null;
    format: string | null;
    status: string | null;
    episodes: number | null;
    nextEpisode: number | null;
    durationMin: number | null;
    season: string | null;
    seasonYear: number | null;
    averageScore: number | null;
    popularity: number | null;
    genres: string[];
    isAdult: boolean;
  };
  entry: LibraryEntryDto | null;
  community: CommunityStats;
  lastWatched: { episodeNumber: number; positionSec: number; durationSec: number; completed: boolean } | null;
  episodeNumbers: number[];
  resumeAt: { episodeNumber: number; positionSec: number | null } | null;
}

export interface CalendarResponse {
  current: { season: string; year: number };
  selected: { season: string; year: number };
  items: Card[];
  airing: { episode: number; airingAt: string; animeId: number; slug: string; title: string; coverUrl: string | null }[];
  serverTime: string;
}

export interface ProfileResponse {
  user: { id: string; username: string | null; name: string; image: string | null; isPrivate: boolean; role: string | null };
  xp: { level: number; totalXp: number; currentLevelXp: number; nextLevelXp: number; progressPercent: number; credits: number };
  stats: {
    titles: number;
    episodes: number;
    completed: number;
    watching: number;
    planned: number;
    liked: number;
    saved: number;
    ratings: number;
    averageRating: number | null;
  };
  badges: { id: string; name: string; description: string; earned: boolean }[];
  quests: { id: string; title: string; description?: string; progress: number; target: number; completed: boolean; rewardXp?: number }[];
  lists: ListSummary[];
}

export interface CommentDto {
  id: string;
  author: PostAuthor;
  body: string;
  createdAt: string;
  isSpoiler: boolean;
  likeCount: number;
  liked: boolean;
  parentId: string | null;
}

export interface PlayerSource {
  url?: string;
  src?: string;
  quality?: string | null;
  label?: string | null;
  type?: string | null;
  language?: string | null;
}

export interface PlayerStreamReady {
  provider: string;
  sources: PlayerSource[];
}
