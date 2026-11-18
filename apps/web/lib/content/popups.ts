import "server-only";

import { and, db, desc, eq, gte, isNull, or, schema, sql } from "@serialanime/db";
import { isSafeHref } from "@serialanime/shared";

/** Popup vurgu renkleri; istemci bunları tema jetonlarına eşler. */
export const POPUP_ACCENTS = ["primary", "sakura", "mikan", "ink"] as const;
export type PopupAccent = (typeof POPUP_ACCENTS)[number];

export interface PopupInput {
  title: string;
  description: string;
  imageUrl: string | null;
  buttonLabel: string | null;
  buttonHref: string | null;
  accent: PopupAccent;
  endsAt: Date | null;
}

export type PopupValidation = { ok: true; value: PopupInput } | { ok: false; error: string };

/**
 * Admin girdisini doğrular. Görsel ve buton bağlantısı yalnızca https ya da site içi
 * `/yol` olabilir (`isSafeHref`); `javascript:` benzeri adresler reddedilir.
 */
export function validatePopupInput(input: Record<string, unknown>, now: Date = new Date()): PopupValidation {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (title.length < 3 || title.length > 80) return { ok: false, error: "invalid_title" };

  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length > 500) return { ok: false, error: "invalid_description" };

  const imageRaw = typeof input.imageUrl === "string" ? input.imageUrl.trim() : "";
  if (imageRaw !== "" && !isSafeHref(imageRaw)) return { ok: false, error: "invalid_image" };

  const href = typeof input.buttonHref === "string" ? input.buttonHref.trim() : "";
  const label = typeof input.buttonLabel === "string" ? input.buttonLabel.trim() : "";
  if (href !== "" && (!isSafeHref(href) || label.length === 0 || label.length > 30)) {
    return { ok: false, error: "invalid_button" };
  }
  if (href === "" && label !== "") return { ok: false, error: "invalid_button" };

  const accent = typeof input.accent === "string" && input.accent !== "" ? input.accent : "primary";
  if (!(POPUP_ACCENTS as readonly string[]).includes(accent)) return { ok: false, error: "invalid_accent" };

  let endsAt: Date | null = null;
  if (typeof input.endsAt === "string" && input.endsAt.trim() !== "") {
    endsAt = new Date(input.endsAt);
    if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() <= now.getTime()) {
      return { ok: false, error: "invalid_end" };
    }
  }

  return {
    ok: true,
    value: {
      title,
      description,
      imageUrl: imageRaw || null,
      buttonLabel: label || null,
      buttonHref: href || null,
      accent: accent as PopupAccent,
      endsAt,
    },
  };
}

export interface PublicPopup {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  buttonLabel: string | null;
  buttonHref: string | null;
  accent: PopupAccent;
}

export interface AdminPopup extends PublicPopup {
  active: boolean;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  seenCount: number;
}

function accentOf(value: string): PopupAccent {
  return (POPUP_ACCENTS as readonly string[]).includes(value) ? (value as PopupAccent) : "primary";
}

function toPublic(row: typeof schema.appPopup.$inferSelect): PublicPopup {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    imageUrl: row.imageUrl,
    buttonLabel: row.buttonLabel,
    buttonHref: row.buttonHref,
    accent: accentOf(row.accent),
  };
}

const LIVE_CONDITION = and(
  eq(schema.appPopup.active, true),
  sql`${schema.appPopup.startsAt} <= now()`,
  or(isNull(schema.appPopup.endsAt), gte(schema.appPopup.endsAt, sql`now()`)),
);

/**
 * Kullanıcının görmesi gereken popup: yayındaki en yeni popup, kullanıcı onu daha önce
 * görmediyse. Oturum yoksa (misafir) "görüldü" kaydı tarayıcıda tutulur; sunucu her
 * durumda yayındaki popup'ı döndürür.
 */
export async function getActivePopup(userId: string | null): Promise<PublicPopup | null> {
  const [row] = await db
    .select({ popup: schema.appPopup })
    .from(schema.appPopup)
    .where(LIVE_CONDITION)
    .orderBy(desc(schema.appPopup.createdAt))
    .limit(1);
  if (!row) return null;

  if (userId) {
    const [seen] = await db
      .select({ popupId: schema.popupSeen.popupId })
      .from(schema.popupSeen)
      .where(and(eq(schema.popupSeen.popupId, row.popup.id), eq(schema.popupSeen.userId, userId)))
      .limit(1);
    if (seen) return null;
  }

  return toPublic(row.popup);
}

export async function listPopups(): Promise<AdminPopup[]> {
  const rows = await db
    .select({
      popup: schema.appPopup,
      seenCount: sql<number>`(select count(*)::int from ${schema.popupSeen} where ${schema.popupSeen.popupId} = ${schema.appPopup.id})`,
    })
    .from(schema.appPopup)
    .orderBy(desc(schema.appPopup.createdAt))
    .limit(50);

  return rows.map(({ popup, seenCount }) => ({
    ...toPublic(popup),
    active: popup.active,
    startsAt: popup.startsAt.toISOString(),
    endsAt: popup.endsAt?.toISOString() ?? null,
    createdAt: popup.createdAt.toISOString(),
    seenCount: Number(seenCount) || 0,
  }));
}

export async function createPopup(userId: string, input: PopupInput): Promise<string | null> {
  const [created] = await db
    .insert(schema.appPopup)
    .values({
      title: input.title,
      description: input.description,
      imageUrl: input.imageUrl,
      buttonLabel: input.buttonLabel,
      buttonHref: input.buttonHref,
      accent: input.accent,
      endsAt: input.endsAt,
      createdBy: userId,
    })
    .returning({ id: schema.appPopup.id });
  return created?.id ?? null;
}

export async function updatePopup(id: string, input: PopupInput, active: boolean): Promise<boolean> {
  const rows = await db
    .update(schema.appPopup)
    .set({
      title: input.title,
      description: input.description,
      imageUrl: input.imageUrl,
      buttonLabel: input.buttonLabel,
      buttonHref: input.buttonHref,
      accent: input.accent,
      endsAt: input.endsAt,
      active,
    })
    .where(eq(schema.appPopup.id, id))
    .returning({ id: schema.appPopup.id });
  return rows.length > 0;
}

export async function setPopupActive(id: string, active: boolean): Promise<boolean> {
  const rows = await db
    .update(schema.appPopup)
    .set({ active })
    .where(eq(schema.appPopup.id, id))
    .returning({ id: schema.appPopup.id });
  return rows.length > 0;
}

export async function deletePopup(id: string): Promise<boolean> {
  const rows = await db.delete(schema.appPopup).where(eq(schema.appPopup.id, id)).returning({ id: schema.appPopup.id });
  return rows.length > 0;
}

/** "Gördü" kaydı kalıcıdır; tekrar gönderim aynı satırı yazar, sayaç artmaz. */
export async function markPopupSeen(userId: string, popupId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.appPopup.id })
    .from(schema.appPopup)
    .where(eq(schema.appPopup.id, popupId))
    .limit(1);
  if (!row) return false;
  await db.insert(schema.popupSeen).values({ popupId, userId }).onConflictDoNothing();
  return true;
}
