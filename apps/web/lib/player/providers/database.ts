import "server-only";

import { and, asc, db, eq, schema } from "@serialanime/db";
import { isHttpsUrl } from "@serialanime/shared";
import type { EpisodeRef, PlayableSource, ResolvedEpisode, SubtitleTrack, VideoProvider } from "@/lib/player/types";

function toSource(kind: string, url: string): PlayableSource | null {
  if (kind === "youtube") return /^[A-Za-z0-9_-]{11}$/.test(url) ? { kind: "youtube", videoId: url } : null;
  if (!isHttpsUrl(url)) return null;
  if (kind === "hls") return { kind: "hls", url };
  if (kind === "file") return { kind: "file", url };
  return null;
}

function toSubtitles(value: unknown): SubtitleTrack[] {
  if (!Array.isArray(value)) return [];
  const tracks: SubtitleTrack[] = [];
  for (const item of value) {
    const track = item as Partial<SubtitleTrack> | null;
    if (track && typeof track.language === "string" && typeof track.label === "string" && typeof track.url === "string" && isHttpsUrl(track.url)) {
      tracks.push({ language: track.language, label: track.label, url: track.url });
    }
  }
  return tracks;
}

/**
 * Yönetim panelinden eklenen kaynaklar. Hak sahibi/belge olmayan satır zaten eklenemez; burada ek olarak
 * kapalı (`enabled = false`) kaynaklar atlanır, böylece kaldırılan içerik bir daha gösterilmez.
 */
export const databaseProvider: VideoProvider = {
  id: "database",
  label: "Lisanslı kaynaklar",
  async resolve(ref: EpisodeRef): Promise<ResolvedEpisode | null> {
    const [row] = await db
      .select()
      .from(schema.videoSource)
      .where(
        and(
          eq(schema.videoSource.animeId, ref.animeId),
          eq(schema.videoSource.episodeNumber, ref.episode),
          eq(schema.videoSource.enabled, true),
        ),
      )
      .orderBy(asc(schema.videoSource.id))
      .limit(1);
    if (!row) return null;

    const source = toSource(row.kind, row.url);
    if (!source) return null;

    return {
      providerId: `database:${row.id}`,
      source,
      subtitles: toSubtitles(row.subtitles),
      skip:
        row.introStartSec !== null && row.introEndSec !== null
          ? { introStartSec: row.introStartSec, introEndSec: row.introEndSec, outroStartSec: row.outroStartSec ?? undefined }
          : undefined,
      license: { holder: row.licenseHolder, proof: row.licenseProof },
    };
  },
};
