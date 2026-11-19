import "server-only";

import { and, asc, db, eq, inArray, isNotNull, schema, sql } from "@serialanime/db";
import {
  contentFilterFor,
  getBadgeDefinition,
  storedSocialLinks,
  type BadgeRarity,
  type BadgeSymbol,
  type ContentViewer,
  type ProfileSocialLink,
} from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";

/**
 * Profil vitrini (Modül 10). Sabitlenen animeler kütüphaneden seçilir; sabitlenen liste yalnızca
 * herkese açık olabilir. 18+ filtresi okuma yolunda yeniden uygulanır — vitrin, yaş kısıtını
 * aşmanın yolu olamaz.
 */

export interface ShowcaseList {
  id: number;
  name: string;
  itemCount: number;
}

export interface ShowcaseBadge {
  id: string;
  title: string;
  rarity: BadgeRarity;
  symbol: BadgeSymbol;
}

export interface ProfileShowcase {
  anime: AnimeCardData[];
  list: ShowcaseList | null;
  links: ProfileSocialLink[];
  badges: ShowcaseBadge[];
}

export const EMPTY_SHOWCASE: ProfileShowcase = { anime: [], list: null, links: [], badges: [] };

export async function getProfileShowcase(
  userId: string,
  viewer: ContentViewer | null,
): Promise<ProfileShowcase> {
  const conditions = [
    eq(schema.libraryEntry.userId, userId),
    isNotNull(schema.libraryEntry.showcasePosition),
  ];
  if (!contentFilterFor(viewer).includeAdult) conditions.push(eq(schema.anime.isAdult, false));

  const [animeRows, listRows, userRows, badgeRows] = await Promise.all([
    db
      .select({
        id: schema.anime.id,
        slug: schema.anime.slug,
        title: schema.anime.displayTitle,
        coverUrl: schema.anime.coverUrl,
        coverColor: schema.anime.coverColor,
        format: schema.anime.format,
        episodes: schema.anime.episodes,
        seasonYear: schema.anime.seasonYear,
        averageScore: schema.anime.averageScore,
        position: schema.libraryEntry.showcasePosition,
      })
      .from(schema.libraryEntry)
      .innerJoin(schema.anime, eq(schema.libraryEntry.animeId, schema.anime.id))
      .where(and(...conditions))
      .orderBy(asc(schema.libraryEntry.showcasePosition))
      .limit(3),
    db
      .select({
        id: schema.customList.id,
        name: schema.customList.name,
        itemCount: sql<number>`(select count(*)::int from custom_list_items i where i.list_id = ${schema.customList.id})`,
      })
      .from(schema.customList)
      .where(
        and(
          eq(schema.customList.userId, userId),
          eq(schema.customList.pinned, true),
          eq(schema.customList.visibility, "public"),
        ),
      )
      .limit(1),
    db
      .select({ socialLinks: schema.user.socialLinks })
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1),
    db
      .select({ badgeId: schema.userBadge.badgeId })
      .from(schema.userBadge)
      .where(
        and(eq(schema.userBadge.userId, userId), isNotNull(schema.userBadge.showcasePosition)),
      )
      .orderBy(asc(schema.userBadge.showcasePosition))
      .limit(3),
  ]);

  return {
    anime: animeRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      coverUrl: row.coverUrl,
      coverColor: row.coverColor,
      format: row.format,
      episodes: row.episodes,
      seasonYear: row.seasonYear,
      averageScore: row.averageScore,
    })),
    list: listRows[0] ?? null,
    links: storedSocialLinks(userRows[0]?.socialLinks),
    // Tanımı kaldırılmış rozet kimlikleri sessizce atılır; vitrin bozuk kayıtla çökmez.
    badges: badgeRows.flatMap((row) => {
      const definition = getBadgeDefinition(row.badgeId);
      return definition
        ? [
            {
              id: definition.id,
              title: definition.title,
              rarity: definition.rarity,
              symbol: definition.symbol,
            },
          ]
        : [];
    }),
  };
}

/**
 * Düzenleyicinin başlangıç değerleri. `getProfileShowcase`'ten farkı 18+ filtresidir: sahibi
 * kendi seçimini her zaman görür, aksi hâlde kaydetmek gizlenen satırları sessizce silerdi.
 */
export async function getShowcaseSelection(
  userId: string,
): Promise<{ animeIds: number[]; listId: number | null; badgeIds: string[] }> {
  const [animeRows, listRows, badgeRows] = await Promise.all([
    db
      .select({ animeId: schema.libraryEntry.animeId })
      .from(schema.libraryEntry)
      .where(
        and(
          eq(schema.libraryEntry.userId, userId),
          isNotNull(schema.libraryEntry.showcasePosition),
        ),
      )
      .orderBy(asc(schema.libraryEntry.showcasePosition))
      .limit(3),
    db
      .select({ id: schema.customList.id })
      .from(schema.customList)
      .where(
        and(
          eq(schema.customList.userId, userId),
          eq(schema.customList.pinned, true),
          eq(schema.customList.visibility, "public"),
        ),
      )
      .limit(1),
    db
      .select({ badgeId: schema.userBadge.badgeId })
      .from(schema.userBadge)
      .where(
        and(eq(schema.userBadge.userId, userId), isNotNull(schema.userBadge.showcasePosition)),
      )
      .orderBy(asc(schema.userBadge.showcasePosition))
      .limit(3),
  ]);

  return {
    animeIds: animeRows.map((row) => row.animeId),
    listId: listRows[0]?.id ?? null,
    badgeIds: badgeRows.map((row) => row.badgeId),
  };
}

/** Vitrindeki anime sırasını yazar. Kimliklerden biri kütüphanede yoksa hiçbir şey değişmez. */
export async function setShowcaseAnime(userId: string, animeIds: number[]): Promise<boolean> {
  if (animeIds.length > 0) {
    const owned = await db
      .select({ animeId: schema.libraryEntry.animeId })
      .from(schema.libraryEntry)
      .where(
        and(eq(schema.libraryEntry.userId, userId), inArray(schema.libraryEntry.animeId, animeIds)),
      );
    if (owned.length !== animeIds.length) return false;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.libraryEntry)
      .set({ showcasePosition: null })
      .where(
        and(eq(schema.libraryEntry.userId, userId), isNotNull(schema.libraryEntry.showcasePosition)),
      );

    for (const [index, animeId] of animeIds.entries()) {
      await tx
        .update(schema.libraryEntry)
        .set({ showcasePosition: index + 1 })
        .where(
          and(
            eq(schema.libraryEntry.userId, userId),
            eq(schema.libraryEntry.animeId, animeId),
          ),
        );
    }
  });
  return true;
}

export type PinListError = "list_not_found" | "list_not_public";

/**
 * Sabitlenen listeyi değiştirir. `null` sabitlemeyi kaldırır. Gizli liste sabitlenemez: vitrin
 * herkese açık olduğu için liste de herkese açık olmalı.
 */
export async function setPinnedList(
  userId: string,
  listId: number | null,
): Promise<{ ok: true } | { ok: false; error: PinListError }> {
  if (listId !== null) {
    const [list] = await db
      .select({ visibility: schema.customList.visibility })
      .from(schema.customList)
      .where(and(eq(schema.customList.id, listId), eq(schema.customList.userId, userId)))
      .limit(1);
    if (!list) return { ok: false, error: "list_not_found" };
    if (list.visibility !== "public") return { ok: false, error: "list_not_public" };
  }

  await db.transaction(async (tx) => {
    await tx
      .update(schema.customList)
      .set({ pinned: false })
      .where(and(eq(schema.customList.userId, userId), eq(schema.customList.pinned, true)));
    if (listId !== null) {
      await tx
        .update(schema.customList)
        .set({ pinned: true })
        .where(and(eq(schema.customList.id, listId), eq(schema.customList.userId, userId)));
    }
  });
  return { ok: true };
}

/** Kazanılmamış rozet sergilenemez: yazma öncesi sahiplik tek sorguda doğrulanır. */
export async function hasAllBadges(userId: string, badgeIds: string[]): Promise<boolean> {
  if (badgeIds.length === 0) return true;
  const owned = await db
    .select({ badgeId: schema.userBadge.badgeId })
    .from(schema.userBadge)
    .where(and(eq(schema.userBadge.userId, userId), inArray(schema.userBadge.badgeId, badgeIds)));
  return owned.length === badgeIds.length;
}

/**
 * Vitrindeki rozetleri yazar. Kazanılmamış bir rozet gönderilirse hiçbir şey değişmez —
 * vitrin, sahip olunmayan bir rozeti sergilemenin yolu olamaz.
 */
export async function setShowcaseBadges(userId: string, badgeIds: string[]): Promise<boolean> {
  if (!(await hasAllBadges(userId, badgeIds))) return false;

  await db.transaction(async (tx) => {
    await tx
      .update(schema.userBadge)
      .set({ showcasePosition: null })
      .where(
        and(eq(schema.userBadge.userId, userId), isNotNull(schema.userBadge.showcasePosition)),
      );

    for (const [index, badgeId] of badgeIds.entries()) {
      await tx
        .update(schema.userBadge)
        .set({ showcasePosition: index + 1 })
        .where(
          and(eq(schema.userBadge.userId, userId), eq(schema.userBadge.badgeId, badgeId)),
        );
    }
  });
  return true;
}

export async function setSocialLinks(userId: string, links: ProfileSocialLink[]): Promise<void> {
  await db.update(schema.user).set({ socialLinks: links }).where(eq(schema.user.id, userId));
}
