import "server-only";

import { and, db, desc, eq, notInArray, schema, sql } from "@serialanime/db";
import { contentFilterFor, type ContentViewer } from "@serialanime/shared";
import { listTrending, type AnimeCardData } from "@/lib/catalog/catalog";
import { preferredGenresFor } from "@/lib/profile/preferences";

/**
 * Kişiselleştirilmiş anime önerileri.
 *
 * Algoritma (açıklanabilir, hızlı, ek tablo gerektirmez):
 *  1. Kullanıcının kütüphanesindeki her kayıttan TÜR AĞIRLIĞI çıkarılır. Ağırlık ilişkinin türüne
 *     göre değişir: izleniyor/bitirildi tam puan, planlanan düşük, bırakılan NEGATİF; puan ve
 *     beğeni ağırlığı büyütür.
 *  2. Adaylar popülerlik sırasıyla çekilir (en fazla 300); kütüphanede olan kayıtlar dışlanır —
 *     izlediğin anime tekrar önerilmez.
 *  3. Her aday puanlanır: tür uyumu + topluluk puanı + popülerlik. Tür uyumu baskın olduğu için
 *     sıralama gerçekten zevke göre olur.
 *  4. Kütüphane boşsa onboarding'de seçilen türler tohum olarak kullanılır (talimat §11): yeni
 *     kullanıcı da zevkine yakın başlıklar görür. Tercih de yoksa trend listesine düşülür —
 *     soğuk başlangıç hiçbir zaman boş ekran göstermez.
 *
 * 18+ ve Safe Mode filtreleri `contentFilterFor` üzerinden uygulanır: öneri, göremeyeceğin bir
 * başlığı asla döndürmez.
 */

export interface Recommendation {
  anime: AnimeCardData;
  reason: string;
}

const STATUS_WEIGHT: Record<string, number> = {
  watching: 3,
  completed: 2.5,
  on_hold: 1,
  planned: 0.75,
  dropped: -2.5,
};

function visibilityCondition(viewer: ContentViewer | null) {
  const filter = contentFilterFor(viewer);
  const conditions = [];
  if (!filter.includeAdult) conditions.push(eq(schema.anime.isAdult, false));
  if (filter.excludeEcchi)
    conditions.push(sql`not (${schema.anime.genres} @> ARRAY['Ecchi']::text[])`);
  return conditions;
}

async function libraryWeights(
  userId: string,
): Promise<{ weights: Map<string, number>; seen: number[] }> {
  const rows = await db
    .select({
      animeId: schema.libraryEntry.animeId,
      status: schema.libraryEntry.status,
      ratingHalfSteps: schema.libraryEntry.ratingHalfSteps,
      liked: schema.libraryEntry.liked,
      genres: schema.anime.genres,
    })
    .from(schema.libraryEntry)
    .innerJoin(schema.anime, eq(schema.libraryEntry.animeId, schema.anime.id))
    .where(eq(schema.libraryEntry.userId, userId))
    .limit(300)
    .catch(() => []);

  const weights = new Map<string, number>();
  const seen: number[] = [];
  for (const row of rows) {
    seen.push(row.animeId);
    const base = row.status ? (STATUS_WEIGHT[row.status] ?? 0) : 0;
    // 1 (0,5★) … 10 (5★) → -1 … +1
    const rating = row.ratingHalfSteps ? (row.ratingHalfSteps - 5.5) / 4.5 : 0;
    const weight = base + rating * 1.5 + (row.liked ? 1 : 0);
    if (weight === 0) continue;
    for (const genre of row.genres ?? []) {
      weights.set(genre, (weights.get(genre) ?? 0) + weight);
    }
  }
  return { weights, seen };
}

export async function recommendForUser(
  viewer: ContentViewer | null,
  userId: string | null,
  limit = 12,
): Promise<Recommendation[]> {
  if (!userId) {
    const trending = await listTrending(viewer, limit).catch(() => []);
    return trending.map((anime) => ({ anime, reason: "Bu hafta öne çıkanlar" }));
  }

  const { weights, seen } = await libraryWeights(userId);
  // Onboarding tercihleri kütüphaneden bağımsız çalışır: kütüphane boşken tek sinyal bunlar.
  const preferred = await preferredGenresFor(userId).catch(() => []);

  if (weights.size === 0) {
    if (preferred.length === 0) {
      const trending = await listTrending(viewer, limit).catch(() => []);
      return trending.map((anime) => ({ anime, reason: "Bu hafta öne çıkanlar" }));
    }
    for (const genre of preferred) weights.set(genre, 1.6);
  } else {
    // Kütüphane sinyali baskın kalır; tercihler yalnızca hafif bir yön verir.
    for (const genre of preferred) weights.set(genre, (weights.get(genre) ?? 0) + 0.6);
  }

  const topGenres = [...weights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .filter(([, weight]) => weight > 0)
    .map(([genre]) => genre);

  const rows = await db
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
      genres: schema.anime.genres,
      popularity: schema.anime.popularity,
    })
    .from(schema.anime)
    .where(
      and(
        ...visibilityCondition(viewer),
        seen.length > 0 ? notInArray(schema.anime.id, seen) : undefined,
      ),
    )
    .orderBy(desc(sql`coalesce(${schema.anime.popularity}, 0)`))
    .limit(300)
    .catch(() => []);

  const scored = rows.map((row) => {
    const genres = row.genres ?? [];
    const genreScore = genres.reduce((total, genre) => total + (weights.get(genre) ?? 0), 0);
    const shared = genres.filter((genre) => topGenres.includes(genre));
    const quality = (row.averageScore ?? 60) / 40;
    const popularity = Math.log10(1 + (row.popularity ?? 0)) / 2;
    // Tür uyumu baskın; ortak tür yoksa kaliteli/popüler başlıklar altta kalır.
    const score = genreScore * 1.6 + shared.length * 0.8 + quality + popularity;
    const card: AnimeCardData = {
      id: row.id,
      slug: row.slug,
      title: row.title,
      coverUrl: row.coverUrl,
      coverColor: row.coverColor,
      format: row.format,
      episodes: row.episodes,
      seasonYear: row.seasonYear,
      averageScore: row.averageScore,
    };
    return {
      anime: card,
      score,
      reason:
        shared.length > 0
          ? `Sevdiğin türler: ${shared.slice(0, 2).join(", ")}`
          : "Zevkine yakın bir seçim",
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ anime, reason }) => ({ anime, reason }));
}
