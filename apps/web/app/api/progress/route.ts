import { isEpisodeComplete, isLibraryStatus, normalizeLibraryProgress, validateProgress } from "@serialanime/shared";
import { and, db, eq, schema, sql } from "@serialanime/db";
import { awardOncePerItemDailyCapped, recordQuestEvent } from "@/lib/engagement/gamification";
import { findViewableAnime } from "@/lib/catalog/catalog";
import { jsonError, jsonOk, parsePositiveInt, readJsonObject } from "@/lib/core/http";
import { getLibraryRow } from "@/lib/library/library";
import { recordStreakActivity } from "@/lib/engagement/streak";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const MAX_EPISODE = 5000;

/**
 * Oynatıcının bölüm ilerlemesi (saniye). Bölüm %80'e ulaşınca "izlendi" olur ve kütüphanedeki
 * izlenen bölüm sayısı (yalnızca ileri) güncellenir. Sunucu, istemcinin "tamamlandı" iddiasına güvenmez:
 * eşik burada hesaplanır.
 */
export async function PUT(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = parsePositiveInt(body.animeId);
  const episode = parsePositiveInt(body.episode, MAX_EPISODE);
  const progress = validateProgress(body.positionSec, body.durationSec);
  if (animeId === null || episode === null || !progress.ok) return jsonError("invalid_body", 400);

  const anime = await findViewableAnime(user.viewer, animeId);
  if (!anime) return jsonError("not_found", 404);

  const completed = isEpisodeComplete(progress.value);

  await db
    .insert(schema.watchProgress)
    .values({
      userId: user.id,
      animeId,
      episodeNumber: episode,
      positionSec: progress.value.positionSec,
      durationSec: progress.value.durationSec,
      completed,
    })
    .onConflictDoUpdate({
      target: [schema.watchProgress.userId, schema.watchProgress.animeId, schema.watchProgress.episodeNumber],
      set: {
        positionSec: progress.value.positionSec,
        durationSec: progress.value.durationSec,
        // Bir kez izlendi işaretlenen bölüm, başa sarılınca "izlenmedi" olmaz.
        completed: sql`${schema.watchProgress.completed} or ${completed}`,
        updatedAt: sql`now()`,
      },
    });

  // İzlenme yoğunluğu: konumun düştüğü 1/100'lük dilime bir sayaç eklenir (en çok izlenen kısımlar).
  const bucket = Math.min(
    99,
    Math.floor((progress.value.positionSec / Math.max(progress.value.durationSec, 1)) * 100),
  );
  await db
    .insert(schema.episodeHeat)
    .values({ animeId, episodeNumber: episode, bucket, hits: 1 })
    .onConflictDoUpdate({
      target: [schema.episodeHeat.animeId, schema.episodeHeat.episodeNumber, schema.episodeHeat.bucket],
      set: { hits: sql`${schema.episodeHeat.hits} + 1` },
    })
    .catch(() => undefined);

  // Anime Streak: en az bir dakika izlenmiş her hareket seriye işlenir. Gün anahtarı sunucuda
  // sabit olduğundan aynı gün kaç kez çağrılırsa çağrılsın seri yalnızca bir kez büyür.
  if (progress.value.positionSec >= 60) {
    await recordStreakActivity(user.id, progress.value.positionSec).catch(() => undefined);
  }

  if (completed) {
    // İdempotency anahtarı kullanıcı+anime+bölüm: aynı bölüm tekrar %80 izlense de yeniden ödül vermez.
    await Promise.all([
      awardOncePerItemDailyCapped(user.id, "episode_watched", 10, 15, `${animeId}:${episode}`),
      recordQuestEvent(user.id, "episode_watched", `episode_watched:${user.id}:${animeId}:${episode}`),
    ]);

    const existing = await getLibraryRow(user.id, animeId);
    if (!existing || existing.episodesWatched < episode) {
      const current = existing && isLibraryStatus(existing.status) ? existing.status : null;
      const next = normalizeLibraryProgress({
        status: current === "planned" || current === null ? "watching" : current,
        episodesWatched: Math.max(existing?.episodesWatched ?? 0, episode),
        totalEpisodes: anime.episodes,
      });
      await db
        .insert(schema.libraryEntry)
        .values({
          userId: user.id,
          animeId,
          status: next.status,
          episodesWatched: next.episodesWatched,
          startedAt: new Date(),
          completedAt: next.status === "completed" ? new Date() : null,
        })
        .onConflictDoUpdate({
          target: [schema.libraryEntry.userId, schema.libraryEntry.animeId],
          set: {
            status: next.status,
            episodesWatched: next.episodesWatched,
            completedAt: next.status === "completed" ? sql`coalesce(${schema.libraryEntry.completedAt}, now())` : null,
            updatedAt: sql`now()`,
          },
        });
    }
  }

  return jsonOk({ ok: true, completed });
}


/**
 * "Kaldığın yerden devam et" rafından bir bölümü kaldırır: yalnızca ilerleme satırı silinir,
 * kütüphane kaydı ve izleme geçmişi istatistikleri etkilenmez.
 */
export async function DELETE(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  const animeId = parsePositiveInt(body.animeId);
  const episode = parsePositiveInt(body.episode, MAX_EPISODE);
  if (animeId === null || episode === null) return jsonError("invalid_body", 400);

  await db
    .delete(schema.watchProgress)
    .where(
      and(
        eq(schema.watchProgress.userId, user.id),
        eq(schema.watchProgress.animeId, animeId),
        eq(schema.watchProgress.episodeNumber, episode),
      ),
    );

  return jsonOk({ ok: true });
}
