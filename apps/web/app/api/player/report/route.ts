import { and, db, eq, schema } from "@serialanime/db";
import type { PlayerCachedSource } from "@serialanime/db";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";
import { verifyMediaToken } from "@/lib/player/sign";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Oynatıcı bir kaynağı oynatamadığında (ör. hoster "video silindi" diyor) buraya bildirir.
 *
 * İstek imzalı medya jetonunu taşır; sunucu jetonu doğrulayıp içindeki upstream adresi o bölümün
 * önbelleğinden çıkarır. Böylece bozuk kaynak başka kullanıcılara gösterilmez.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return jsonError("invalid_request", 400);

  const animeId = parsePositiveInt(body.animeId);
  const episode = parsePositiveInt(body.episode, 5000);
  const claims = typeof body.token === "string" ? verifyMediaToken(body.token) : null;
  if (animeId === null || episode === null || !claims) return jsonError("invalid_request", 400);

  const rows = await db
    .select({ id: schema.playerStreamCache.id, sources: schema.playerStreamCache.sources })
    .from(schema.playerStreamCache)
    .where(
      and(
        eq(schema.playerStreamCache.animeId, animeId),
        eq(schema.playerStreamCache.episodeNumber, episode),
      ),
    )
    .limit(1)
    .catch(() => []);

  const row = rows[0];
  if (!row) return jsonOk({ removed: false });

  const remaining = row.sources.filter((source: PlayerCachedSource) => source.url !== claims.u);
  if (remaining.length === row.sources.length) return jsonOk({ removed: false });

  /*
   * Tüm kaynaklar bozuk çıktıysa kayıt SİLİNİR. Bir sonraki açılışta bölüm yeniden taranır —
   * "önceden tarandıysa yeniden taranmasın, ama tüm kaynaklar bozuksa yeniden taransın" kuralı.
   */
  if (remaining.length === 0) {
    await db.delete(schema.playerStreamCache).where(eq(schema.playerStreamCache.id, row.id));
    return jsonOk({ removed: true, remaining: 0, rescansNextOpen: true });
  }

  await db
    .update(schema.playerStreamCache)
    .set({ sources: remaining, updatedAt: new Date() })
    .where(eq(schema.playerStreamCache.id, row.id));

  return jsonOk({ removed: true, remaining: remaining.length });
}
