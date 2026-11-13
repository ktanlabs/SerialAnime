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
