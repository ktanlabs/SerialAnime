"use client";

import { useEffect, useRef } from "react";
import { usePlayerHost } from "@/components/player/PlayerHostProvider";

interface EpisodePlayerProps {
  animeId: number;
  episodeNumber: number;
  title: string;
  posterUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
  /** Sıradaki bölüm (son bölümde null). */
  nextEpisode: { number: number; href: string } | null;
  /** Bu bölümün yol adresi; mini oynatıcıdan geri dönüş için kullanılır. */
  pageHref: string;
}

/**
 * Oynatıcı yuvası.
 *
 * Gerçek oynatıcı kök kabuktaki `PlayerHostProvider` içinde tek örnek olarak yaşar.
 * Bu bileşen yalnızca sayfadaki yeri ayırır ve oynatıcıya hangi bölümü göstereceğini söyler.
 * Böylece sayfa değişince video yeniden yüklenmez; mini oynatıcıya kesintisiz geçilir.
 */
export function EpisodePlayer({
  animeId,
  episodeNumber,
  title,
  posterUrl,
  signedIn,
  initialPositionSec,
  nextEpisode,
  pageHref,
}: EpisodePlayerProps) {
  const host = usePlayerHost();
  const slotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!host) return;
    host.attach(
      {
        animeId,
        episodeNumber,
        title,
        posterUrl,
        signedIn,
        initialPositionSec,
        nextEpisode,
        pageHref,
      },
      slotRef.current,
    );
    // nextEpisode nesnesi her render'da yeni olabilir: ilkel alanları dinle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, animeId, episodeNumber, title, posterUrl, signedIn, initialPositionSec, nextEpisode?.number, nextEpisode?.href, pageHref]);

  useEffect(() => {
    const node = slotRef.current;
    return () => {
      host?.detach(node);
    };
  }, [host]);

  return (
    <div
      ref={slotRef}
      className="aspect-video w-full overflow-hidden rounded-control bg-black ring-1 ring-white/5"
      aria-hidden="true"
    />
  );
}