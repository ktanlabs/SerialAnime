"use client";

import { useCallback, useState } from "react";
import { Check, MonitorPlay } from "lucide-react";
import { AnimePlayer, type PlayerSourceInfo } from "@/components/player/AnimePlayer";

interface EpisodePlayerProps {
  animeId: number;
  episodeNumber: number;
  title: string;
  posterUrl: string | null;
  signedIn: boolean;
  initialPositionSec: number;
}

/**
 * Oynatıcı + sayfadaki kaynak listesi. Kaynak seçimi oynatıcının üstünde değil, altında
 * ayrı bir bölümde durur; hangi kaynağın açık olduğu burada tutulur.
 */
export function EpisodePlayer({
  animeId,
  episodeNumber,
  title,
  posterUrl,
  signedIn,
  initialPositionSec,
}: EpisodePlayerProps) {
  const [sources, setSources] = useState<PlayerSourceInfo[]>([]);
  const [request, setRequest] = useState<{ index: number; tick: number } | null>(null);

  const handleSources = useCallback((next: PlayerSourceInfo[]) => setSources(next), []);

  const select = useCallback((index: number) => {
    setRequest((current) => ({ index, tick: (current?.tick ?? 0) + 1 }));
  }, []);

  const healthy = sources.filter((source) => !source.bad);
  const hidden = sources.length - healthy.length;

  return (
    <div className="flex flex-col">
      <div className="-mx-4 overflow-hidden border-y border-line bg-black sm:mx-0 sm:rounded-[var(--radius-card)] sm:border">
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
        />
      </div>

      {healthy.length > 0 ? (
        <section aria-label="Video kaynakları" className="mt-3 rounded-[var(--radius-card)] border border-line bg-surface p-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wide text-muted">
              <MonitorPlay className="size-3.5" aria-hidden="true" />
              Kaynaklar
            </p>
            <p className="text-[0.7rem] font-medium text-muted">
              {healthy.length} kaynak · biri açılmazsa otomatik diğerine geçilir
            </p>
          </div>

          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {healthy.map((source) => (
              <button
                key={source.index}
                type="button"
                onClick={() => select(source.index)}
                aria-pressed={source.active}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                  source.active
                    ? "border-accent bg-accent/12 text-fg"
                    : "border-line bg-surface-2 text-muted hover:border-accent/50 hover:text-fg"
                }`}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-semibold">{source.server ?? `Kaynak ${source.index + 1}`}</span>
                  <span className="text-[0.68rem] font-medium text-muted">
                    {source.quality ? `${source.quality} · ` : ""}
                    {source.active ? "Oynatılıyor" : "Bu kaynağa geç"}
                  </span>
                </span>
                {source.active ? <Check className="size-4 shrink-0 text-accent" aria-hidden="true" /> : null}
              </button>
            ))}
          </div>

          {hidden > 0 ? (
            <p className="mt-2 text-[0.7rem] font-medium text-muted">
              {hidden} bozuk/silinmiş kaynak listeden çıkarıldı.
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
