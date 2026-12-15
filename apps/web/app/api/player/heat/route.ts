import { and, db, eq, schema } from "@serialanime/db";
import { jsonError, jsonOk, parsePositiveInt } from "@/lib/core/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BUCKETS = 100;

/**
 * Bölümün izlenme yoğunluğu ("en çok izlenen kısımlar").
 *
 * Her ilerleme kaydı, konumun denk geldiği 1/100'lük dilimin sayacını bir artırır. Burada
 * 0-1 aralığına normalize edilmiş 100 değer döner: oynatıcı ilerleme çubuğunun üstüne
 * parlaklık olarak çizer. Veri yoksa boş dizi döner.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const animeId = parsePositiveInt(url.searchParams.get("animeId"));
  const episode = parsePositiveInt(url.searchParams.get("episode"), 5000);
  if (animeId === null || episode === null) return jsonError("invalid_request", 400);

  const rows = await db
    .select({ bucket: schema.episodeHeat.bucket, hits: schema.episodeHeat.hits })
    .from(schema.episodeHeat)
    .where(
      and(eq(schema.episodeHeat.animeId, animeId), eq(schema.episodeHeat.episodeNumber, episode)),
    )
    .catch(() => []);

  if (rows.length === 0) return jsonOk({ heat: [] as number[] });

  const buckets = new Array<number>(BUCKETS).fill(0);
  let max = 0;
  for (const row of rows) {
    if (row.bucket < 0 || row.bucket >= BUCKETS) continue;
    buckets[row.bucket] = row.hits;
    if (row.hits > max) max = row.hits;
  }
  return jsonOk({
    heat: max > 0 ? buckets.map((value) => Number((value / max).toFixed(3))) : [],
  });
}
