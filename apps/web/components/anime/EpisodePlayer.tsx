import Link from "next/link";
import { Info } from "lucide-react";
import type { ResolvedEpisode } from "@/lib/player/types";

interface EpisodePlayerProps {
  episode: ResolvedEpisode | null;
  animeSlug: string;
  episodeNumber: number;
}

/**
 * Oynatıcı yeri. `resolveEpisode` bir kaynak döndürmüyorsa (Faz 9'a kadar hep böyle) dürüst bir
 * "henüz yok" durumu gösterir — sahte ya da harici bir oynatıcıya YÖNLENDİRME yapılmaz.
 */
export function EpisodePlayer({ episode, animeSlug, episodeNumber }: EpisodePlayerProps) {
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

  // Faz 9'da PlayerAdapter (YouTube/HLS) burada bağlanacak.
  return (
    <div className="flex aspect-video w-full items-center justify-center rounded-card bg-surface-2 text-sm text-muted">
      {episodeNumber}. bölüm oynatılıyor…
    </div>
  );
}
