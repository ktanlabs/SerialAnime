"use client";

import { AnimePlayer } from "@/components/player/AnimePlayer";

interface EpisodePlayerProps {
  animeId: number;
  episodeNumber: number;
  title: string;
  posterUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
  /** Sıradaki bölüm (son bölümde null). */
  nextEpisode: { number: number; href: string } | null;
  /** Önceki bölüm (ilk bölümde null). */
  prevEpisode: { number: number; href: string } | null;
}

/**
 * Oynatıcı sarmalı.
 *
 * Kaynak seçimi oynatıcının içindedir (ayarlar menüsü). Sayfada oynatıcının altında
 * ikinci bir kaynak listesi yoktur: video ile sayfa içeriği arasında ek yazı kalmaz.
 */
export function EpisodePlayer({
  animeId,
  episodeNumber,
  title,
  posterUrl,
  signedIn,
  initialPositionSec,
  nextEpisode,
  prevEpisode,
}: EpisodePlayerProps) {
  return (
    <div className="overflow-hidden rounded-control bg-black ring-1 ring-white/5">
      <AnimePlayer
        key={`${animeId}-${episodeNumber}`}
        animeId={animeId}
        episodeNumber={episodeNumber}
        title={title}
        posterUrl={posterUrl}
        signedIn={signedIn}
        initialPositionSec={initialPositionSec}
        nextEpisode={nextEpisode}
        prevEpisode={prevEpisode}
      />
    </div>
  );
}
