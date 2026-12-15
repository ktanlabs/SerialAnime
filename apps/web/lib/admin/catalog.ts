import "server-only";

import { and, db, desc, eq, ilike, isNull, or, schema } from "@serialanime/db";
import { writeAuditLog } from "@/lib/moderation/audit";

export interface AdminAnimeRow {
  id: number;
  anilistId: number;
  slug: string;
  displayTitle: string;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleNative: string | null;
  synopsisTr: string | null;
  coverUrl: string | null;
  bannerUrl: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  seasonYear: number | null;
  genres: string[];
  isAdult: boolean;
  updatedAt: string;
}

export interface CatalogFilter {
  q?: string;
  filter?: "all" | "missing-cover" | "adult" | "no-synopsis";
  limit?: number;
}

export async function listAdminAnime(filter: CatalogFilter = {}): Promise<AdminAnimeRow[]> {
  const term = (filter.q ?? "").trim().slice(0, 80);
  const conditions = [];
  if (term) {
    conditions.push(
      or(
        ilike(schema.anime.displayTitle, `%${term}%`),
        ilike(schema.anime.titleRomaji, `%${term}%`),
        ilike(schema.anime.titleEnglish, `%${term}%`),
        ilike(schema.anime.slug, `%${term}%`),
      ),
    );
  }
  if (filter.filter === "missing-cover") conditions.push(isNull(schema.anime.coverUrl));
  if (filter.filter === "adult") conditions.push(eq(schema.anime.isAdult, true));
  if (filter.filter === "no-synopsis") conditions.push(isNull(schema.anime.synopsisTr));

  const rows = await db
    .select({
      id: schema.anime.id,
      anilistId: schema.anime.anilistId,
      slug: schema.anime.slug,
      displayTitle: schema.anime.displayTitle,
      titleRomaji: schema.anime.titleRomaji,
      titleEnglish: schema.anime.titleEnglish,
      titleNative: schema.anime.titleNative,
      synopsisTr: schema.anime.synopsisTr,
      coverUrl: schema.anime.coverUrl,
      bannerUrl: schema.anime.bannerUrl,
      format: schema.anime.format,
      status: schema.anime.status,
      episodes: schema.anime.episodes,
      seasonYear: schema.anime.seasonYear,
      genres: schema.anime.genres,
      isAdult: schema.anime.isAdult,
      updatedAt: schema.anime.updatedAt,
    })
    .from(schema.anime)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.anime.popularity))
    .limit(Math.min(Math.max(filter.limit ?? 60, 1), 100));

  return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
}

export type AnimeUpdateResult = { ok: true } | { ok: false; error: "invalid_body" | "not_found" };

function optionalString(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > max) return undefined;
  return trimmed === "" ? null : trimmed;
}

export async function updateAnimeRecord(actorId: string, animeId: number, body: Record<string, unknown>): Promise<AnimeUpdateResult> {
  const patch: Partial<typeof schema.anime.$inferInsert> = {};

  const displayTitle = optionalString(body.displayTitle, 200);
  if (displayTitle === undefined && body.displayTitle !== undefined) return { ok: false, error: "invalid_body" };
  if (typeof displayTitle === "string" && displayTitle.length > 0) patch.displayTitle = displayTitle;

  for (const [key, max] of [
    ["titleRomaji", 200],
    ["titleEnglish", 200],
    ["titleNative", 200],
    ["synopsisTr", 6000],
    ["coverUrl", 500],
    ["bannerUrl", 500],
    ["format", 40],
    ["status", 40],
  ] as const) {
    if (body[key] !== undefined) {
      const parsed = optionalString(body[key], max);
      if (parsed === undefined) return { ok: false, error: "invalid_body" };
      patch[key] = parsed;
    }
  }

  if (body.episodes !== undefined) {
    if (body.episodes === null || body.episodes === "") patch.episodes = null;
    else {
      const n = Number(body.episodes);
      if (!Number.isInteger(n) || n < 0 || n > 100000) return { ok: false, error: "invalid_body" };
      patch.episodes = n;
    }
  }
  if (body.seasonYear !== undefined) {
    if (body.seasonYear === null || body.seasonYear === "") patch.seasonYear = null;
    else {
      const n = Number(body.seasonYear);
      if (!Number.isInteger(n) || n < 1900 || n > 2200) return { ok: false, error: "invalid_body" };
      patch.seasonYear = n;
    }
  }
  if (body.genres !== undefined) {
    if (!Array.isArray(body.genres) && typeof body.genres !== "string") return { ok: false, error: "invalid_body" };
    const list = Array.isArray(body.genres)
      ? body.genres.map((entry) => String(entry).trim()).filter(Boolean)
      : String(body.genres).split(",").map((entry) => entry.trim()).filter(Boolean);
    if (list.length > 30 || list.some((entry) => entry.length > 40)) return { ok: false, error: "invalid_body" };
    patch.genres = list;
  }
  if (body.isAdult !== undefined) {
    if (typeof body.isAdult !== "boolean") return { ok: false, error: "invalid_body" };
    patch.isAdult = body.isAdult;
  }

  if (Object.keys(patch).length === 0) return { ok: false, error: "invalid_body" };

  const updated = await db
    .update(schema.anime)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(schema.anime.id, animeId))
    .returning({ id: schema.anime.id });
  if (updated.length === 0) return { ok: false, error: "not_found" };

  await writeAuditLog({
    actorId,
    action: "catalog.update",
    targetType: "anime",
    targetId: String(animeId),
    metadata: { fields: Object.keys(patch) },
  });
  return { ok: true };
}

export async function deleteAnimeRecord(actorId: string, animeId: number): Promise<BooleanResult> {
  const [row] = await db
    .select({ id: schema.anime.id, title: schema.anime.displayTitle })
    .from(schema.anime)
    .where(eq(schema.anime.id, animeId))
    .limit(1);
  if (!row) return { ok: false, error: "not_found" };

  await db.delete(schema.anime).where(eq(schema.anime.id, animeId));
  await writeAuditLog({
    actorId,
    action: "catalog.delete",
    targetType: "anime",
    targetId: String(animeId),
    metadata: { title: row.title },
  });
  return { ok: true };
}

type BooleanResult = { ok: true } | { ok: false; error: "not_found" };
