import "server-only";

import { and, asc, db, desc, eq, inArray, isNull, schema } from "@serialanime/db";
import { halfStepsToStars, storedSocialLinks } from "@serialanime/shared";

/**
 * Hesap verisi dışa aktarma (Modül 19). Kullanıcının kendi verisini tek bir JSON dosyasında
 * toplar; başka hiçbir alan (oturum, parola özeti, cihaz anahtarı, başkalarının mesajları)
 * dosyaya girmez.
 */

export const EXPORT_VERSION = 1;

/** Tek bir koleksiyonun dosyaya girebilecek üst sınırı — yanıt boyutu sınırsız büyümesin. */
const ROW_LIMIT = 5000;

export interface AccountExport {
  version: number;
  exportedAt: string;
  account: {
    id: string;
    username: string | null;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    bio: string | null;
    birthDate: string;
    createdAt: string;
    isPrivate: boolean;
    showOnlineStatus: boolean;
    wrappedPublic: boolean;
    socialLinks: { label: string; url: string }[];
  };
  preferences: {
    autoSkipIntro: boolean;
    autoplayNextEpisode: boolean;
    notifications: {
      follows: boolean;
      likes: boolean;
      replies: boolean;
      reposts: boolean;
      mentions: boolean;
      system: boolean;
    };
  };
  library: {
    anime: { id: number; slug: string; title: string; isAdult: boolean };
    status: string | null;
    episodesWatched: number;
    rating: number | null;
    liked: boolean;
    saved: boolean;
    showcasePosition: number | null;
    startedAt: string | null;
    completedAt: string | null;
    updatedAt: string;
  }[];
  lists: {
    id: number;
    name: string;
    description: string | null;
    visibility: string;
    pinned: boolean;
    createdAt: string;
    updatedAt: string;
    items: {
      animeId: number;
      anime: string;
      position: number;
      note: string | null;
      addedAt: string;
    }[];
  }[];
  watchProgress: {
    animeId: number;
    anime: string;
    episodeNumber: number;
    positionSec: number;
    durationSec: number;
    completed: boolean;
    updatedAt: string;
  }[];
  posts: {
    id: string;
    body: string;
    createdAt: string;
    editedAt: string | null;
    replyToId: string | null;
    repostOfId: string | null;
  }[];
  comments: {
    id: string;
    animeId: number;
    anime: string;
    episodeNumber: number | null;
    body: string;
    isSpoiler: boolean;
    createdAt: string;
    editedAt: string | null;
  }[];
  social: { following: string[]; followers: string[] };
  badges: { id: string; earnedAt: string }[];
}

/** Kullanıcı kimliklerini kullanıcı adına çevirir (silinmiş hesaplar atlanır). */
async function usernamesFor(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ username: schema.user.username })
    .from(schema.user)
    .where(inArray(schema.user.id, ids));
  return rows.flatMap((row) => (row.username ? [row.username] : []));
}

export async function buildAccountExport(userId: string): Promise<AccountExport | null> {
  const [userRow] = await db
    .select({
      id: schema.user.id,
      username: schema.user.username,
      name: schema.user.name,
      email: schema.user.email,
      emailVerified: schema.user.emailVerified,
      image: schema.user.image,
      bio: schema.user.bio,
      birthDate: schema.user.birthDate,
      createdAt: schema.user.createdAt,
      isPrivate: schema.user.isPrivate,
      showOnlineStatus: schema.user.showOnlineStatus,
      wrappedPublic: schema.user.wrappedPublic,
      socialLinks: schema.user.socialLinks,
      autoSkipIntro: schema.user.autoSkipIntro,
      autoplayNextEpisode: schema.user.autoplayNextEpisode,
      notifyFollows: schema.user.notifyFollows,
      notifyLikes: schema.user.notifyLikes,
      notifyReplies: schema.user.notifyReplies,
      notifyReposts: schema.user.notifyReposts,
      notifyMentions: schema.user.notifyMentions,
      notifySystem: schema.user.notifySystem,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  if (!userRow) return null;

  const [libraryRows, listRows, progressRows, postRows, commentRows, followRows, followerRows, badgeRows] =
    await Promise.all([
      db
        .select({
          animeId: schema.anime.id,
          slug: schema.anime.slug,
          title: schema.anime.displayTitle,
          isAdult: schema.anime.isAdult,
          status: schema.libraryEntry.status,
          episodesWatched: schema.libraryEntry.episodesWatched,
          ratingHalfSteps: schema.libraryEntry.ratingHalfSteps,
          liked: schema.libraryEntry.liked,
          saved: schema.libraryEntry.saved,
          showcasePosition: schema.libraryEntry.showcasePosition,
          startedAt: schema.libraryEntry.startedAt,
          completedAt: schema.libraryEntry.completedAt,
          updatedAt: schema.libraryEntry.updatedAt,
        })
        .from(schema.libraryEntry)
        .innerJoin(schema.anime, eq(schema.libraryEntry.animeId, schema.anime.id))
        .where(eq(schema.libraryEntry.userId, userId))
        .orderBy(desc(schema.libraryEntry.updatedAt))
        .limit(ROW_LIMIT),
      db
        .select({
          id: schema.customList.id,
          name: schema.customList.name,
          description: schema.customList.description,
          visibility: schema.customList.visibility,
          pinned: schema.customList.pinned,
          createdAt: schema.customList.createdAt,
          updatedAt: schema.customList.updatedAt,
        })
        .from(schema.customList)
        .where(eq(schema.customList.userId, userId))
        .orderBy(asc(schema.customList.createdAt))
        .limit(ROW_LIMIT),
      db
        .select({
          animeId: schema.watchProgress.animeId,
          title: schema.anime.displayTitle,
          episodeNumber: schema.watchProgress.episodeNumber,
          positionSec: schema.watchProgress.positionSec,
          durationSec: schema.watchProgress.durationSec,
          completed: schema.watchProgress.completed,
          updatedAt: schema.watchProgress.updatedAt,
        })
        .from(schema.watchProgress)
        .innerJoin(schema.anime, eq(schema.watchProgress.animeId, schema.anime.id))
        .where(eq(schema.watchProgress.userId, userId))
        .orderBy(desc(schema.watchProgress.updatedAt))
        .limit(ROW_LIMIT),
      db
        .select({
          id: schema.post.id,
          body: schema.post.body,
          createdAt: schema.post.createdAt,
          editedAt: schema.post.editedAt,
          parentId: schema.post.parentId,
          repostOfId: schema.post.repostOfId,
        })
        .from(schema.post)
        .where(and(eq(schema.post.authorId, userId), isNull(schema.post.deletedAt)))
        .orderBy(desc(schema.post.createdAt))
        .limit(ROW_LIMIT),
      db
        .select({
          id: schema.comment.id,
          animeId: schema.comment.animeId,
          title: schema.anime.displayTitle,
          episodeNumber: schema.comment.episodeNumber,
          body: schema.comment.body,
          isSpoiler: schema.comment.isSpoiler,
          createdAt: schema.comment.createdAt,
          editedAt: schema.comment.editedAt,
        })
        .from(schema.comment)
        .innerJoin(schema.anime, eq(schema.comment.animeId, schema.anime.id))
        .where(and(eq(schema.comment.userId, userId), isNull(schema.comment.deletedAt)))
        .orderBy(desc(schema.comment.createdAt))
        .limit(ROW_LIMIT),
      db
        .select({ id: schema.follow.followingId })
        .from(schema.follow)
        .where(eq(schema.follow.followerId, userId))
        .limit(ROW_LIMIT),
      db
        .select({ id: schema.follow.followerId })
        .from(schema.follow)
        .where(eq(schema.follow.followingId, userId))
        .limit(ROW_LIMIT),
      db
        .select({ badgeId: schema.userBadge.badgeId, earnedAt: schema.userBadge.earnedAt })
        .from(schema.userBadge)
        .where(eq(schema.userBadge.userId, userId))
        .orderBy(asc(schema.userBadge.earnedAt))
        .limit(ROW_LIMIT),
    ]);

  const listItems =
    listRows.length === 0
      ? []
      : await db
          .select({
            listId: schema.customListItem.listId,
            animeId: schema.customListItem.animeId,
            title: schema.anime.displayTitle,
            position: schema.customListItem.position,
            note: schema.customListItem.note,
            addedAt: schema.customListItem.addedAt,
          })
          .from(schema.customListItem)
          .innerJoin(schema.anime, eq(schema.customListItem.animeId, schema.anime.id))
          .where(inArray(schema.customListItem.listId, listRows.map((row) => row.id)))
          .orderBy(asc(schema.customListItem.position))
          .limit(ROW_LIMIT);

  const [following, followers] = await Promise.all([
    usernamesFor(followRows.map((row) => row.id)),
    usernamesFor(followerRows.map((row) => row.id)),
  ]);

  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    account: {
      id: userRow.id,
      username: userRow.username,
      name: userRow.name,
      email: userRow.email,
      emailVerified: userRow.emailVerified,
      image: userRow.image,
      bio: userRow.bio,
      birthDate: userRow.birthDate,
      createdAt: userRow.createdAt.toISOString(),
      isPrivate: userRow.isPrivate,
      showOnlineStatus: userRow.showOnlineStatus,
      wrappedPublic: userRow.wrappedPublic,
      socialLinks: storedSocialLinks(userRow.socialLinks),
    },
    preferences: {
      autoSkipIntro: userRow.autoSkipIntro,
      autoplayNextEpisode: userRow.autoplayNextEpisode,
      notifications: {
        follows: userRow.notifyFollows,
        likes: userRow.notifyLikes,
        replies: userRow.notifyReplies,
        reposts: userRow.notifyReposts,
        mentions: userRow.notifyMentions,
        system: userRow.notifySystem,
      },
    },
    library: libraryRows.map((row) => ({
      anime: { id: row.animeId, slug: row.slug, title: row.title, isAdult: row.isAdult },
      status: row.status,
      episodesWatched: row.episodesWatched,
      rating: row.ratingHalfSteps === null ? null : halfStepsToStars(row.ratingHalfSteps),
      liked: row.liked,
      saved: row.saved,
      showcasePosition: row.showcasePosition,
      startedAt: row.startedAt?.toISOString() ?? null,
      completedAt: row.completedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
    })),
    lists: listRows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      visibility: row.visibility,
      pinned: row.pinned,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      items: listItems
        .filter((item) => item.listId === row.id)
        .map((item) => ({
          animeId: item.animeId,
          anime: item.title,
          position: item.position,
          note: item.note,
          addedAt: item.addedAt.toISOString(),
        })),
    })),
    watchProgress: progressRows.map((row) => ({
      animeId: row.animeId,
      anime: row.title,
      episodeNumber: row.episodeNumber,
      positionSec: row.positionSec,
      durationSec: row.durationSec,
      completed: row.completed,
      updatedAt: row.updatedAt.toISOString(),
    })),
    posts: postRows.map((row) => ({
      id: row.id,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      replyToId: row.parentId,
      repostOfId: row.repostOfId,
    })),
    comments: commentRows.map((row) => ({
      id: row.id,
      animeId: row.animeId,
      anime: row.title,
      episodeNumber: row.episodeNumber,
      body: row.body,
      isSpoiler: row.isSpoiler,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
    })),
    social: { following, followers },
    badges: badgeRows.map((row) => ({ id: row.badgeId, earnedAt: row.earnedAt.toISOString() })),
  };
}
