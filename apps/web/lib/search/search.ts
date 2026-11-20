import "server-only";

import { and, db, desc, eq, ilike, isNotNull, isNull, or, schema, sql } from "@serialanime/db";
import { buildIdSlug } from "@serialanime/shared";

import { likePattern } from "@/lib/library/search-fold";
import { foldedColumn } from "@/lib/search/title-match";

/**
 * Topluluk araması (arama ekranının Anime dışındaki sekmeleri).
 * Gizli hesapların gönderileri ve özel listeler hiç döndürülmez: arama, görünürlük kurallarını atlamaz.
 */

export interface UserHit {
  username: string;
  name: string;
  image: string | null;
}

export interface PostHit {
  id: string;
  body: string;
  createdAt: string;
  authorUsername: string | null;
}

export interface ListHit {
  id: number;
  slug: string;
  name: string;
  ownerUsername: string | null;
  itemCount: number;
}

export async function searchUsers(query: string, limit = 10): Promise<UserHit[]> {
  // Kullanıcı `%`/`_` yazarsa joker değil düz metin aranır; Türkçe harfler katlanır ("şule" → "sule").
  const pattern = likePattern(query);
  const rows = await db
    .select({ username: schema.user.username, name: schema.user.name, image: schema.user.image })
    .from(schema.user)
    .where(
      and(
        isNotNull(schema.user.username),
        eq(schema.user.onboardingCompleted, true),
        or(
          ilike(foldedColumn(schema.user.username), pattern),
          ilike(foldedColumn(schema.user.displayUsername), pattern),
          ilike(foldedColumn(schema.user.name), pattern),
        ),
      ),
    )
    .orderBy(desc(schema.user.username))
    .limit(limit);

  return rows
    .filter((row): row is UserHit => row.username !== null)
    .map((row) => ({ username: row.username, name: row.name, image: row.image }));
}

/** Kök gönderiler (yanıtlar değil), yalnızca herkese açık hesaplardan. */
export async function searchPosts(query: string, limit = 10): Promise<PostHit[]> {
  const pattern = likePattern(query);
  const rows = await db
    .select({
      id: schema.post.id,
      body: schema.post.body,
      createdAt: schema.post.createdAt,
      authorUsername: schema.user.username,
    })
    .from(schema.post)
    .innerJoin(schema.user, eq(schema.post.authorId, schema.user.id))
    .where(
      and(
        isNull(schema.post.deletedAt),
        isNull(schema.post.parentId),
        eq(schema.user.isPrivate, false),
        ilike(foldedColumn(schema.post.body), pattern),
      ),
    )
    .orderBy(desc(schema.post.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    authorUsername: row.authorUsername,
  }));
}

/** Yalnızca herkese açık listeler. */
export async function searchLists(query: string, limit = 10): Promise<ListHit[]> {
  const pattern = likePattern(query);
  const rows = await db
    .select({
      id: schema.customList.id,
      name: schema.customList.name,
      ownerUsername: schema.user.username,
      itemCount: sql<number>`(select count(*)::int from custom_list_items i where i.list_id = ${schema.customList.id})`,
    })
    .from(schema.customList)
    .innerJoin(schema.user, eq(schema.customList.userId, schema.user.id))
    .where(and(eq(schema.customList.visibility, "public"), ilike(foldedColumn(schema.customList.name), pattern)))
    .orderBy(desc(schema.customList.updatedAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    slug: buildIdSlug(row.name, row.id),
    name: row.name,
    ownerUsername: row.ownerUsername,
    itemCount: row.itemCount,
  }));
}
