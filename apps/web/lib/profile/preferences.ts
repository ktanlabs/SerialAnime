import "server-only";

import { db, eq, schema, sql } from "@serialanime/db";

/**
 * Kullanıcının onboarding'de seçtiği türler.
 *
 * `completedAt` dolu ise kullanıcı adımı ya tamamlamış ya da atlamıştır: bir daha onboarding'e
 * alınmaz. Boş dizi + dolu tarih "atladı" anlamına gelir.
 */
export interface GenrePreferences {
  genres: string[];
  completedAt: Date | null;
}

export async function getGenrePreferences(userId: string): Promise<GenrePreferences> {
  const [row] = await db
    .select({
      genres: schema.user.preferredGenres,
      completedAt: schema.user.genrePreferencesAt,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1)
    .catch(() => []);

  return {
    genres: (row?.genres ?? []).filter((genre): genre is string => typeof genre === "string"),
    completedAt: row?.completedAt ?? null,
  };
}

export async function saveGenrePreferences(userId: string, genres: string[]): Promise<void> {
  await db
    .update(schema.user)
    .set({ preferredGenres: genres, genrePreferencesAt: sql`now()`, updatedAt: sql`now()` })
    .where(eq(schema.user.id, userId));
}

/** Öneri motoru için: yalnızca tamamlanmış tercihler döner. */
export async function preferredGenresFor(userId: string): Promise<string[]> {
  const preferences = await getGenrePreferences(userId);
  return preferences.completedAt === null ? [] : preferences.genres;
}
