import Link from "next/link";
import { Info } from "lucide-react";
import { VideoPlayer } from "@/components/player/VideoPlayer";
import type { ResolvedEpisode } from "@/lib/player/types";

interface EpisodePlayerProps {
  episode: ResolvedEpisode | null;
  animeId: number;
  animeSlug: string;
  episodeNumber: number;
  signedIn: boolean;
  initialPositionSec: number;
  autoSkipIntro: boolean;
  autoplayNext: boolean;
  nextHref: string | null;
}

/**
 * Bölüm oynatıcısı. `resolveEpisode` kaynak döndürmezse (lisanslı kaynak eklenmemiş ya da kapatılmış) dürüst bir
 * "henüz yok" durumu gösterilir — harici bir oynatıcıya YÖNLENDİRME yapılmaz. Kaynaklar yönetim panelinden,
 * hak sahibi ve belge kaydıyla eklenir.
 */
export function EpisodePlayer({ episode, animeId, animeSlug, episodeNumber, ...playback }: EpisodePlayerProps) {
  if (!episode) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-card bg-surface-2 p-6 text-center">
        <Info className="size-8 text-muted" aria-hidden="true" />
        <p className="font-semibold">Bu bölüm henüz sitemizde yok</p>
        <p className="text-sm text-muted">Lisanslı kaynaklar eklendikçe bölümler burada oynatılabilir olacak.</p>
        <Link href={`/anime/${animeSlug}`} className="mt-2 text-sm font-semibold text-accent">
          Anime sayfasına dön
        </Link>
      </div>
    );
  }

  if (episode.source.kind === "youtube") {
    return (
      <div className="aspect-video w-full overflow-hidden bg-black sm:rounded-card">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${episode.source.videoId}?rel=0`}
          title={`${episodeNumber}. bölüm`}
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="size-full border-0"
        />
      </div>
    );
  }

  return (
    <VideoPlayer
      animeId={animeId}
      episodeNumber={episodeNumber}
      source={{ kind: episode.source.kind, url: episode.source.url }}
      subtitles={episode.subtitles}
      skip={episode.skip}
      {...playback}
    />
  );
}
