import "server-only";

import { and, asc, count, db, desc, eq, schema, sql } from "@serialanime/db";
import {
  ITEMS_PER_LIST_MAX,
  LISTS_PER_USER_MAX,
  contentFilterFor,
  isListVisibility,
  validateReorder,
  type ContentViewer,
  type ListVisibility,
} from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { recordQuestEvent } from "@/lib/engagement/gamification";

export interface ListCover {
  id: number;
  slug: string;
  coverUrl: string | null;
  coverColor: string | null;
}

export interface ListSummary {
  id: number;
  name: string;
  description: string | null;
  visibility: ListVisibility;
  itemCount: number;
  updatedAt: string;
  /** `animeId` verildiyse: bu anime listede mi? */
  contains?: boolean;
  /** Kart önizlemesi: listenin ilk birkaç afişi (yalnızca `covers` istendiğinde dolar). */
  covers?: ListCover[];
}

export interface ListQueryOptions {
  /** Kartlarda gösterilecek afiş sayısı (en fazla 4). Verilmezse ek sorgu çalışmaz. */
  covers?: number;
}

type ListRow = typeof schema.customList.$inferSelect;

function toVisibility(value: string): ListVisibility {
  return isListVisibility(value) ? value : "private";
}

/** Kullanıcının listeleri (öğe sayısıyla). `animeId` verilirse her listede o anime var mı işaretlenir. */
export async function listMyLists(
  userId: string,
  animeId?: number,
  options: ListQueryOptions = {},
): Promise<ListSummary[]> {
  const rows = await db
    .select({
      id: schema.customList.id,
      name: schema.customList.name,
      description: schema.customList.description,
      visibility: schema.customList.visibility,
      updatedAt: schema.customList.updatedAt,
      itemCount: sql<number>`(select count(*)::int from custom_list_items i where i.list_id = ${schema.customList.id})`,
      contains:
        animeId === undefined
          ? sql<boolean>`false`
          : sql<boolean>`exists (select 1 from custom_list_items i where i.list_id = ${schema.customList.id} and i.anime_id = ${animeId})`,
    })
    .from(schema.customList)
    .where(eq(schema.customList.userId, userId))
    .orderBy(desc(schema.customList.updatedAt))
    .limit(LISTS_PER_USER_MAX);

  const summaries: ListSummary[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    visibility: toVisibility(row.visibility),
    itemCount: row.itemCount,
    updatedAt: row.updatedAt.toISOString(),
    ...(animeId === undefined ? {} : { contains: row.contains }),
  }));

  const coverLimit = Math.min(Math.max(Math.trunc(options.covers ?? 0), 0), 4);
  if (coverLimit === 0 || summaries.length === 0) return summaries;

  // Tek sorguda her listenin ilk N afişi: listeler başına ayrı sorgu atmak yerine
  // pencere fonksiyonuyla bölümlenir. 18+ afişler önizlemeye hiç girmez.
  const coverRows = await db.execute<{
    list_id: number;
    id: number;
    slug: string;
    cover_url: string | null;
    cover_color: string | null;
  }>(sql`
    select t.list_id, t.id, t.slug, t.cover_url, t.cover_color
    from (
      select i.list_id,
             a.id,
             a.slug,
             a.cover_url,
             a.cover_color,
             row_number() over (partition by i.list_id order by i.position, i.id) as rn
      from custom_list_items i
      join anime a on a.id = i.anime_id
      where i.list_id in (${sql.join(summaries.map((summary) => sql`${summary.id}`), sql`, `)})
        and a.is_adult = false
    ) t
    where t.rn <= ${coverLimit}
    order by t.list_id, t.rn
  `);

  const coversByList = new Map<number, ListCover[]>();
  for (const row of coverRows.rows) {
    const bucket = coversByList.get(row.list_id) ?? [];
    bucket.push({ id: row.id, slug: row.slug, coverUrl: row.cover_url, coverColor: row.cover_color });
    coversByList.set(row.list_id, bucket);
  }
  for (const summary of summaries) {
    const covers = coversByList.get(summary.id);
    if (covers) summary.covers = covers;
  }

  return summaries;
}

export async function countMyLists(userId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(schema.customList).where(eq(schema.customList.userId, userId));
  return row?.n ?? 0;
}

export async function createList(userId: string, input: { name: string; description: string | null; visibility: ListVisibility }) {
  const [row] = await db
    .insert(schema.customList)
    .values({ userId, name: input.name, description: input.description, visibility: input.visibility })
    .returning();
  if (!row) throw new Error("Liste oluşturulamadı.");
  await recordQuestEvent(userId, "list_created", `list_created:${row.id}`);
  return row;
}

export async function getListRow(listId: number): Promise<ListRow | null> {
  const [row] = await db.select().from(schema.customList).where(eq(schema.customList.id, listId)).limit(1);
  return row ?? null;
}

/** Listeyi görme yetkisi: sahibi her zaman; diğerleri yalnızca herkese açık listeleri. */
export function canViewList(list: ListRow, viewerUserId: string | null): boolean {
  return list.userId === viewerUserId || list.visibility === "public";
}

export interface ListItemView extends AnimeCardData {
  note: string | null;
  position: number;
}

/**
 * Liste öğeleri. İzleyicinin 18+ filtresi uygulanır: yetkisiz izleyici 18+ animeleri hiç görmez
 * (sahibi bile yaş kısıtı sonradan değişirse göremez).
 */
export async function getListItems(listId: number, viewer: ContentViewer | null): Promise<ListItemView[]> {
  const conditions = [eq(schema.customListItem.listId, listId)];
  if (!contentFilterFor(viewer).includeAdult) conditions.push(eq(schema.anime.isAdult, false));

  return db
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
      note: schema.customListItem.note,
      position: schema.customListItem.position,
    })
    .from(schema.customListItem)
    .innerJoin(schema.anime, eq(schema.customListItem.animeId, schema.anime.id))
    .where(and(...conditions))
    .orderBy(asc(schema.customListItem.position));
}

export type AddItemResult = { ok: true } | { ok: false; error: "list_full" | "already_in_list" };

export async function addListItem(listId: number, animeId: number, note: string | null): Promise<AddItemResult> {
  const [stats] = await db
    .select({ n: count(), maxPos: sql<number>`coalesce(max(${schema.customListItem.position}), -1)::int` })
    .from(schema.customListItem)
    .where(eq(schema.customListItem.listId, listId));

  if ((stats?.n ?? 0) >= ITEMS_PER_LIST_MAX) return { ok: false, error: "list_full" };

  const inserted = await db
    .insert(schema.customListItem)
    .values({ listId, animeId, note, position: (stats?.maxPos ?? -1) + 1 })
    .onConflictDoNothing({ target: [schema.customListItem.listId, schema.customListItem.animeId] })
    .returning({ id: schema.customListItem.id });

  if (inserted.length === 0) return { ok: false, error: "already_in_list" };
  await touchList(listId);
  return { ok: true };
}

/** Liste öğesinin notunu yazar; not `null`/boş ise not kaldırılır. Öğe listede yoksa `false`. */
export async function updateListItemNote(listId: number, animeId: number, note: string | null): Promise<boolean> {
  const updated = await db
    .update(schema.customListItem)
    .set({ note })
    .where(and(eq(schema.customListItem.listId, listId), eq(schema.customListItem.animeId, animeId)))
    .returning({ id: schema.customListItem.id });
  if (updated.length === 0) return false;

  await touchList(listId);
  return true;
}

export async function removeListItem(listId: number, animeId: number): Promise<boolean> {
  const removed = await db
    .delete(schema.customListItem)
    .where(and(eq(schema.customListItem.listId, listId), eq(schema.customListItem.animeId, animeId)))
    .returning({ id: schema.customListItem.id });
  if (removed.length === 0) return false;

  // Sıra numaralarını boşluksuz tut.
  await db.execute(sql`
    update custom_list_items i set position = r.rn
    from (select id, row_number() over (order by position) - 1 as rn from custom_list_items where list_id = ${listId}) r
    where i.id = r.id and i.position <> r.rn
  `);
  await touchList(listId);
  return true;
}

/**
 * `order`: izleyicinin GÖRDÜĞÜ animelerin yeni sırası; görünür öğelerin tam bir permütasyonu olmalı.
 * İzleyiciye gizli öğeler (ör. 18+ tercihi kapalıyken) silinmez: görünürlerin ardına, eski göreli sıralarıyla yerleşir.
 */
export async function reorderListItems(listId: number, order: number[], viewer: ContentViewer | null): Promise<boolean> {
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ animeId: schema.customListItem.animeId, isAdult: schema.anime.isAdult })
      .from(schema.customListItem)
      .innerJoin(schema.anime, eq(schema.customListItem.animeId, schema.anime.id))
      .where(eq(schema.customListItem.listId, listId))
      .orderBy(asc(schema.customListItem.position));

    const includeAdult = contentFilterFor(viewer).includeAdult;
    const visible = existing.filter((row) => includeAdult || !row.isAdult).map((row) => row.animeId);
    const hidden = existing.filter((row) => !includeAdult && row.isAdult).map((row) => row.animeId);

    const check = validateReorder(visible, order);
    if (!check.ok) return false;

    for (const [position, animeId] of [...check.value, ...hidden].entries()) {
      await tx
        .update(schema.customListItem)
        .set({ position })
        .where(and(eq(schema.customListItem.listId, listId), eq(schema.customListItem.animeId, animeId)));
    }
    await tx.update(schema.customList).set({ updatedAt: sql`now()` }).where(eq(schema.customList.id, listId));
    return true;
  });
}

export async function getUsername(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ username: schema.user.username })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);
  return row?.username ?? null;
}

async function touchList(listId: number): Promise<void> {
  await db.update(schema.customList).set({ updatedAt: sql`now()` }).where(eq(schema.customList.id, listId));
}

export { LISTS_PER_USER_MAX };
