/** Sunucu yanıtlarının tipleri — web'deki lib fonksiyonlarının döndürdüğü şekillerin aynısı. */

export interface AnimeCard {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  coverColor: string | null;
  format: string | null;
  episodes: number | null;
  seasonYear: number | null;
  averageScore: number | null;
  reason?: string;
}

export interface SpotlightItem extends AnimeCard {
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
  body: string;
  createdAt: string;
  author: PostAuthor;
}

export interface Post {
  id: string;
  body: string;
  parentId?: string | null;
  createdAt: string;
  editedAt?: string | null;
  author: PostAuthor;
  likeCount: number;
  replyCount: number;
  repostCount?: number;
  liked?: boolean;
  bookmarked?: boolean;
  reposted?: boolean;
  /** Saf yeniden paylaşım (gövdesiz) ise orijinal gönderi. */
  repostOf?: EmbeddedPost | null;
  /** Alıntı ise alıntılanan gönderi. */
  quoteOf?: EmbeddedPost | null;
}

export interface Trend {
  tag: string;
  count: number;
}

export interface CommentNode {
  id: string;
  parentId: string | null;
  depth: number;
  body: string;
  isSpoiler: boolean;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  author: { id: string; username: string | null; image: string | null } | null;
  mine: boolean;
  likeCount: number;
  likedByMe: boolean;
  replies?: CommentNode[];
}

export interface HomeResponse {
  greeting: string | null;
  spotlights: SpotlightItem[];
  continueWatching: ContinueItem[];
  rails: { id: string; title: string; hint: string | null; items: AnimeCard[] }[];
  community: Post[];
}

export interface EpisodeGroup {
  label: string;
  episodes: number[];
  pages: { label: string; episodes: number[] }[];
}

export interface LibraryEntry {
  status: string | null;
  episodesWatched: number;
  rating: number | null;
  liked: boolean;
  saved: boolean;
}

export interface TitleResponse {
  anime: {
    id: number;
    slug: string;
    title: string;
    titleRomaji: string | null;
    titleEnglish: string | null;
    titleNative: string | null;
    synopsis: string | null;
    /** Türkçe özet; dolu ise `synopsis` yerine gösterilir. */
    synopsisTr?: string | null;
    coverUrl: string | null;
    coverColor: string | null;
    bannerUrl: string | null;
    format: string | null;
    status: string | null;
    episodes: number | null;
    durationMin: number | null;
    season: string | null;
    seasonYear: number | null;
    startDate: string | null;
    endDate: string | null;
    averageScore: number | null;
    popularity: number | null;
    genres: string[];
    studios: { name: string; isAnimationStudio?: boolean }[];
    isAdult: boolean;
    trailerSite: string | null;
    trailerId: string | null;
    nextEpisode: number | null;
    nextAiringAt: string | null;
  };
  library: LibraryEntry | null;
  stats: { ratingAverage: number; ratingCount: number; likeCount: number; saveCount: number } | null;
  resume: { episodeNumber: number; positionSec: number; durationSec: number; completed: boolean } | null;
  episodeGroups: EpisodeGroup[];
  /** Bölüm numarası → TMDB'den gelen kendine özgü kapak, ad ve özet. */
  episodeMedia?: Record<number, { stillUrl?: string | null; title?: string | null; overview?: string | null }>;
  /** Bölüm numarası → yayın tarihi (ISO). */
  airDates?: Record<number, string>;
  /** Bölüm numarası → izleme yüzdesi ve bitirme durumu. */
  progress?: Record<number, { percent: number; completed: boolean }>;
  watchedEpisodes?: number[];
  similar: AnimeCard[];
}

export interface LibraryResponse {
  filter: string;
  items: (AnimeCard & { status: string | null; episodesWatched: number; rating: number | null })[];
}

export interface BrowseResponse {
  items: AnimeCard[];
  hasMore: boolean;
  page: number;
}

export interface ProfileShowcaseData {
  anime: AnimeCard[];
  list: { id: number; name: string; itemCount: number } | null;
  links: { label: string; url: string }[];
  badges: { id: string; title: string; rarity: string; symbol: string }[];
}

export interface ProfileResponse {
  profile: {
    id: string;
    username: string;
    image: string | null;
    bio: string | null;
    isPrivate: boolean;
    showOnlineStatus: boolean;
    followerCount: number;
    followingCount: number;
    createdAt: string;
    isSelf: boolean;
    bannerKey?: string;
  };
  relation: { edge: "none" | "following" | "requested"; blockedByTarget: boolean; blockedTarget: boolean } | null;
  canSeePosts: boolean;
  posts: Post[];
  badges: string[];
  showcase: ProfileShowcaseData;
}

export interface NotificationsResponse {
  unreadCount: number;
  groups: { type: string; items: { id: string; body: string; createdAt: string; read: boolean; href: string | null }[] }[];
}

export interface ConversationSummary {
  id: string;
  otherUser: { id: string; username: string | null; name: string; image: string | null };
  lastMessage: { body: string; createdAt: string } | null;
  unreadCount: number;
  status?: string;
}

export interface ConversationDetail {
  id: string;
  otherUser: { id: string; username: string | null; name: string; image: string | null };
  messages: { id: string; body: string; createdAt: string; mine: boolean }[];
  status?: string;
  requestPending?: boolean;
}

export interface StreamSource {
  url: string;
  type: string;
  quality: string | null;
  server: string | null;
}

export interface StreamResponse {
  status?: "pending";
  retryAfter?: number;
  provider?: string;
  sources?: StreamSource[];
  subtitles?: { label: string; url: string }[];
  expiresAt?: string;
}

export interface StreakDay {
  day: string;
  weekday: string;
  active: boolean;
  today: boolean;
}

export interface StreakResponse {
  current: number;
  longest: number;
  totalDays: number;
  todayActive: boolean;
  atRisk: boolean;
  week: StreakDay[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string | null;
  displayName: string | null;
  image: string | null;
  periodXp: number;
  level: number;
  isViewer: boolean;
}

export interface LeaderboardResponse {
  period: "week" | "all";
  entries: LeaderboardEntry[];
  viewer: LeaderboardEntry | null;
  participants: number;
}
