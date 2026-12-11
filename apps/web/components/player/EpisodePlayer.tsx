"use client";

import { useCallback, useState } from "react";
import { Check, ChevronDown, MonitorPlay } from "lucide-react";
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
 * Kaynak listesi oynatıcının altında katlanır bir panel olarak durur: varsayılan kapalıdır,
 * seçim yapılınca kendiliğinden kapanır. Böylece oynatıcı ile yorumlar arasında kalıcı bir
 * blok kalmaz; kaynak değiştirmek isteyen başlığa dokunur.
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
  const [open, setOpen] = useState(false);

  const handleSources = useCallback((next: PlayerSourceInfo[]) => setSources(next), []);

  const select = useCallback((index: number) => {
    setRequest((current) => ({ index, tick: (current?.tick ?? 0) + 1 }));
    // Seçim tamamlandı: panel kapanır, oynatıcı ekranın geri kalanını bırakır.
    setOpen(false);
  }, []);

  const healthy = sources.filter((source) => !source.bad);
  const hidden = sources.length - healthy.length;
  const active = healthy.find((source) => source.active) ?? healthy[0] ?? null;
  const activeLabel = active ? (active.server ?? `Kaynak ${active.index + 1}`) : null;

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

      {healthy.length > 0 ? (
        <section aria-label="Video kaynakları" className="mt-3 rounded-xl border border-border bg-card">
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            aria-expanded={open}
            aria-controls="kaynak-listesi"
            className="press flex w-full items-center gap-2.5 px-3.5 py-3 text-left"
          >
            <MonitorPlay className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">
                Kaynak
                <span className="ml-1.5 font-normal text-muted-foreground">{activeLabel}</span>
              </span>
              <span className="block text-xs text-muted-foreground">
                {healthy.length} sunucu · biri açılmazsa otomatik geçilir
              </span>
            </span>
            <span className="shrink-0 text-xs font-medium text-primary">{open ? "Kapat" : "Değiştir"}</span>
            <ChevronDown
              className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>

          {open ? (
            <div id="kaynak-listesi" className="rise-in border-t border-border p-2.5">
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {healthy.map((source) => (
                  <button
                    key={source.index}
                    type="button"
                    onClick={() => select(source.index)}
                    aria-pressed={source.active}
                    className={cn(
                      "press flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left",
                      source.active
                        ? "border-primary bg-accent-soft text-foreground"
                        : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium">{source.server ?? `Kaynak ${source.index + 1}`}</span>
                      <span className="text-xs text-muted-foreground">
                        {source.quality ? `${source.quality} · ` : ""}
                        {source.active ? "Oynatılıyor" : "Bu kaynağa geç"}
                      </span>
                    </span>
                    {source.active ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
                  </button>
                ))}
              </div>

              {hidden > 0 ? (
                <p className="mt-2 px-1 text-xs text-muted-foreground">{hidden} bozuk/silinmiş kaynak listeden çıkarıldı.</p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
