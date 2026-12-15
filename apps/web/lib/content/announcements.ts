import "server-only";

import { and, db, desc, eq, gte, isNull, or, schema, sql } from "@serialanime/db";
import type { AnnouncementInput, AnnouncementTone } from "@serialanime/shared";

export interface PublicAnnouncement {
  id: string;
  message: string;
  tone: AnnouncementTone;
  linkHref: string | null;
  linkLabel: string | null;
  createdAt: string;
  /** Son 3 günde yayınlandıysa açılışta popup olarak gösterilir (banner yerine). */
  isFresh: boolean;
}

const FRESH_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

/** Şu an gösterilecek duyuru: etkin, başlamış ve süresi dolmamış olanların en yenisi. */
export async function getActiveAnnouncement(): Promise<PublicAnnouncement | null> {
  const [row] = await db
    .select()
    .from(schema.announcement)
    .where(
      and(
        eq(schema.announcement.active, true),
        sql`${schema.announcement.startsAt} <= now()`,
        or(isNull(schema.announcement.endsAt), gte(schema.announcement.endsAt, sql`now()`)),
      ),
    )
    .orderBy(desc(schema.announcement.createdAt))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    message: row.message,
    tone: row.tone === "warning" ? "warning" : "info",
    linkHref: row.linkHref,
    linkLabel: row.linkLabel,
    createdAt: row.createdAt.toISOString(),
    isFresh: Date.now() - row.createdAt.getTime() < FRESH_WINDOW_MS,
  };
}

/** Bu kullanıcı duyuru popup'ını daha önce kalıcı olarak kapattı mı? */
export async function hasDismissedAnnouncement(userId: string, announcementId: string): Promise<boolean> {
  const [row] = await db
    .select({ announcementId: schema.announcementDismissal.announcementId })
    .from(schema.announcementDismissal)
    .where(
      and(
        eq(schema.announcementDismissal.announcementId, announcementId),
        eq(schema.announcementDismissal.userId, userId),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** Kapatmayı kalıcı olarak kaydeder (aynı duyuru için tekrar çağrılabilir). */
export async function dismissAnnouncement(userId: string, announcementId: string): Promise<void> {
  // Yalnızca gerçekten var olan bir duyuru için kayıt oluşturulur (yabancı kimlikle satır açılmasın).
  const [exists] = await db
    .select({ id: schema.announcement.id })
    .from(schema.announcement)
    .where(eq(schema.announcement.id, announcementId))
    .limit(1);
  if (!exists) return;
  await db
    .insert(schema.announcementDismissal)
    .values({ userId, announcementId })
    .onConflictDoNothing();
}

export async function listAnnouncements() {
  const rows = await db.select().from(schema.announcement).orderBy(desc(schema.announcement.createdAt)).limit(50);
  return rows.map((row) => ({
    id: row.id,
    message: row.message,
    tone: row.tone,
    active: row.active,
    endsAt: row.endsAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createAnnouncement(userId: string, input: AnnouncementInput): Promise<string | null> {
  const [created] = await db
    .insert(schema.announcement)
    .values({ message: input.message, tone: input.tone, linkHref: input.linkHref, linkLabel: input.linkLabel, endsAt: input.endsAt, createdBy: userId })
    .returning({ id: schema.announcement.id });
  return created?.id ?? null;
}

export async function setAnnouncementActive(id: string, active: boolean): Promise<boolean> {
  const rows = await db.update(schema.announcement).set({ active }).where(eq(schema.announcement.id, id)).returning({ id: schema.announcement.id });
  return rows.length > 0;
}

export async function deleteAnnouncement(id: string): Promise<boolean> {
  const rows = await db.delete(schema.announcement).where(eq(schema.announcement.id, id)).returning({ id: schema.announcement.id });
  return rows.length > 0;
}
