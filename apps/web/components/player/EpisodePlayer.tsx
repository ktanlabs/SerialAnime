"use client";

import { useCallback, useState } from "react";
import { Check, MonitorPlay } from "lucide-react";
import { AnimePlayer, type PlayerSourceInfo } from "@/components/player/AnimePlayer";
import { cn } from "@/lib/core/cn";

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
 * Oynatıcı + kaynak seçimi.
 *
 * Kaynaklar oynatıcının hemen altında tek satır çip olarak durur: sunucu adı ve
 * kalite tek bakışta görünür, seçim tek dokunuştur. Bozuk kaynaklar listede
 * görünmez.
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
  const [sources, setSources] = useState<PlayerSourceInfo[]>([]);
  const [request, setRequest] = useState<{ index: number; tick: number } | null>(null);

  const handleSources = useCallback((next: PlayerSourceInfo[]) => setSources(next), []);

  const select = useCallback((index: number) => {
    setRequest((current) => ({ index, tick: (current?.tick ?? 0) + 1 }));
  }, []);

  const healthy = sources.filter((source) => !source.bad);
  const active = healthy.find((source) => source.active) ?? healthy[0] ?? null;

  return (
    <div className="flex flex-col">
      <div className="overflow-hidden rounded-control bg-black ring-1 ring-white/5">
        <AnimePlayer
          key={`${animeId}-${episodeNumber}`}
          animeId={animeId}
          episodeNumber={episodeNumber}
          title={title}
          posterUrl={posterUrl}
          signedIn={signedIn}
          initialPositionSec={initialPositionSec}
          onSourcesChange={handleSources}
          sourceRequest={request}
          nextEpisode={nextEpisode}
          prevEpisode={prevEpisode}
        />
      </div>

      {healthy.length > 1 ? (
        <div data-player-hide className="mt-2 flex items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground">
            <MonitorPlay className="size-3.5" aria-hidden="true" />
            Kaynak
          </span>
          <div className="hide-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
            {healthy.map((source) => {
              const selected = source.index === active?.index;
              return (
                <button
                  key={source.index}
                  type="button"
                  onClick={() => select(source.index)}
                  aria-pressed={selected}
                  className={cn(
                    "press-flat inline-flex h-8 shrink-0 items-center gap-1 rounded-control border px-3 text-xs font-semibold transition-colors",
                    selected
                      ? "border-primary/40 bg-primary/12 text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {selected ? <Check className="size-3" aria-hidden="true" /> : null}
                  <span className="max-w-[9rem] truncate">{source.server ?? `Kaynak ${source.index + 1}`}</span>
                  {source.quality ? (
                    <span className="text-[0.625rem] font-medium opacity-70">{source.quality}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
