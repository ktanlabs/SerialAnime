"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";

interface TrailerFacadeProps {
  /** Doğrulanmış YouTube kimliği (`isSafeYouTubeId`). */
  videoId: string;
  title: string;
  /** Sayfa açılırken gösterilen afiş (AniList görseli). */
  posterUrl: string | null;
}

/**
 * Tıklayınca yüklenen fragman: sayfa açılırken hiçbir üçüncü taraf betiği, iframe'i ya da görseli
 * yüklenmez (performans + gizlilik). Gömme `youtube-nocookie.com` üzerinden yapılır.
 */
export function TrailerFacade({ videoId, title, posterUrl }: TrailerFacadeProps) {
  const [active, setActive] = useState(false);

  if (active) {
    return (
      <iframe
        className="aspect-video w-full rounded-card"
        src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
        title={`${title} fragmanı`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setActive(true)}
      aria-label={`${title} fragmanını oynat`}
      className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-card bg-muted"
    >
      {posterUrl ? <Image src={posterUrl} alt="" fill unoptimized sizes="100vw" className="object-cover opacity-80" /> : null}
      <span className="relative grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
        <Play className="size-7 fill-current" aria-hidden="true" />
      </span>
    </button>
  );
}
