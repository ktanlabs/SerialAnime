import {
  EMPTY_LIBRARY_ENTRY,
  MAX_EPISODES_WATCHED,
  isLibraryStatus,
  normalizeLibraryProgress,
  validateRating,
  type LibraryEntryDto,
} from "@serialanime/shared";
import { and, db, eq, schema, sql } from "@serialanime/db";
import { findViewableAnime } from "@/lib/catalog/catalog";
import { recordQuestEvent } from "@/lib/engagement/gamification";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { getLibraryEntry, getLibraryRow, libraryRowToDto } from "@/lib/library/library";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface Context {
  params: Promise<{ animeId: string }>;
}

export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const animeId = parsePositiveInt((await context.params).animeId);
  if (animeId === null) return jsonError("invalid_anime", 400);
  if (!(await findViewableAnime(user.viewer, animeId))) return jsonError("not_found", 404);

  return jsonOk<LibraryEntryDto>(await getLibraryEntry(user.id, animeId));
}

/**
 * Kısmi güncelleme: gövdede bulunan alanlar değişir, diğerleri korunur.
 * { status?, episodesWatched?, rating? (0,5–5 ya da null), liked?, saved? }
 * Tüm doğrulama ve 18+ kontrolü sunucudadır.
 */
export async function PUT(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const animeId = parsePositiveInt((await context.params).animeId);
  if (animeId === null) return jsonError("invalid_anime", 400);

  const anime = await findViewableAnime(user.viewer, animeId);
  if (!anime) return jsonError("not_found", 404);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const existing = await getLibraryRow(user.id, animeId);

  // --- Alan doğrulama ---
  let status = existing && isLibraryStatus(existing.status) ? existing.status : null;
  if ("status" in body) {
    if (body.status !== null && !isLibraryStatus(body.status)) return jsonError("invalid_status", 400);
    status = body.status as typeof status;
  }

  let episodesWatched = existing?.episodesWatched ?? 0;
  if ("episodesWatched" in body) {
    const value = body.episodesWatched;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > MAX_EPISODES_WATCHED) {
      return jsonError("invalid_progress", 400);
    }
    episodesWatched = value;
  }

  let ratingHalfSteps = existing?.ratingHalfSteps ?? null;
  if ("rating" in body) {
    if (body.rating === null) {
      ratingHalfSteps = null;
    } else {
      const rating = validateRating(body.rating);
      if (!rating.ok) return jsonError("invalid_rating", 400);
      ratingHalfSteps = rating.value;
    }
  }

  let liked = existing?.liked ?? false;
  if ("liked" in body) {
    if (typeof body.liked !== "boolean") return jsonError("invalid_liked", 400);
    liked = body.liked;
  }

  let saved = existing?.saved ?? false;
  if ("saved" in body) {
    if (typeof body.saved !== "boolean") return jsonError("invalid_saved", 400);
    saved = body.saved;
  }

  const progress = normalizeLibraryProgress({ status, episodesWatched, totalEpisodes: anime.episodes });

  // --- Tamamen boşalan kaydı sil ---
  const isEmpty =
    progress.status === null && progress.episodesWatched === 0 && ratingHalfSteps === null && !liked && !saved;
  if (isEmpty) {
    if (existing) {
      await db
        .delete(schema.libraryEntry)
        .where(and(eq(schema.libraryEntry.userId, user.id), eq(schema.libraryEntry.animeId, animeId)));
    }
    return jsonOk<LibraryEntryDto>(EMPTY_LIBRARY_ENTRY);
  }

  // --- Zaman damgaları ---
  const now = new Date();
  const wasCompleted = existing?.status === "completed";
  const startedAt =
    existing?.startedAt ?? (progress.status && progress.status !== "planned" ? now : null);
  const completedAt =
    progress.status === "completed" ? (wasCompleted ? (existing?.completedAt ?? now) : now) : null;

  const values = {
    userId: user.id,
    animeId,
    status: progress.status,
    episodesWatched: progress.episodesWatched,
    ratingHalfSteps,
    liked,
    saved,
    startedAt,
    completedAt,
  };

  const [row] = await db
    .insert(schema.libraryEntry)
    .values(values)
    .onConflictDoUpdate({
      target: [schema.libraryEntry.userId, schema.libraryEntry.animeId],
      set: {
        status: values.status,
        episodesWatched: values.episodesWatched,
        ratingHalfSteps: values.ratingHalfSteps,
        liked: values.liked,
        saved: values.saved,
        startedAt: values.startedAt,
        completedAt: values.completedAt,
        updatedAt: sql`now()`,
      },
    })
    .returning();

  // Bu animeye ilk kez puan veriliyorsa görev olayı üretir (idempotency anahtarı anime bazlı: puanı
  // değiştirmek tekrar tekrar saymaz, yalnızca "hiç puan yokken puan verildi" anı sayılır).
  const hadNoRatingBefore = existing === null || existing.ratingHalfSteps === null;
  if (ratingHalfSteps !== null && hadNoRatingBefore) {
    await recordQuestEvent(user.id, "rating_given", `rating_given:${user.id}:${animeId}`);
  }

  return jsonOk<LibraryEntryDto>(libraryRowToDto(row));
}
