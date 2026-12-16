"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Share2, Users } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { ShareDialog } from "@/components/share/ShareDialog";
import { useWatchRoomContext } from "@/components/player/WatchRoomProvider";
import type { AnimeCard } from "@/lib/catalog/anime-card";

interface EpisodeActionsProps {
  animeId: number;
  title: string;
  path: string;
  prevHref: string | null;
  nextHref: string | null;
  animeSlug?: string;
  coverUrl?: string | null;
  episodes?: number | null;
  seasonYear?: number | null;
}

const PILL =
  "press inline-flex h-9 items-center justify-center gap-1.5 rounded-control bg-secondary px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent";

const ICON_PILL = cn(PILL, "px-0");

export function EpisodeActions({
  animeId,
  title,
  path,
  prevHref,
  nextHref,
  animeSlug,
  coverUrl = null,
  episodes = null,
  seasonYear = null,
}: EpisodeActionsProps) {
  const router = useRouter();
  const roomCtx = useWatchRoomContext();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  function url() {
    return new URL(path, window.location.origin).toString();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Pano izni yoksa sessizce geç.
    }
  }

  async function toggleSaved() {
    if (pending) return;
    setPending(true);
    const next = !saved;
    const response = await fetch(`/api/library/${animeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ saved: next }),
    }).catch(() => null);
    setPending(false);
    if (!response) return;
    if (response.status === 401) {
      router.push("/giris");
      return;
    }
    if (response.ok) {
      setSaved(next);
      router.refresh();
    }
  }

  const anime: AnimeCard | null = animeSlug
    ? {
        id: animeId,
        slug: animeSlug,
        title,
        coverUrl,
        episodes,
        seasonYear,
      }
    : null;

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_2.25rem_2.25rem_2.25rem] items-stretch gap-1.5 pb-1">
        <button type="button" onClick={() => setShareOpen(true)} className={cn(PILL, "min-w-0")}>
          <Share2 className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Paylaş</span>
        </button>

        <button
          type="button"
          onClick={() => roomCtx?.setPanelOpen(true)}
          aria-label="İzleme odası aç"
          title="Arkadaşlarınla birlikte izle"
          className="press inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-control bg-primary px-2 text-xs font-bold text-primary-foreground shadow-[0_6px_18px_-8px_var(--primary)] transition-[background-color,transform] hover:bg-primary/90 active:scale-[0.98]"
        >
          <Users className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Oda aç</span>
        </button>

        <button
          type="button"
          onClick={() => void toggleSaved()}
          aria-pressed={saved}
          aria-label={saved ? "Listeden çıkar" : "Listeye ekle"}
          className="press grid h-9 place-items-center rounded-control bg-secondary text-foreground transition-colors hover:bg-accent"
        >
          {saved ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
        </button>

        {prevHref ? (
          <Link href={prevHref} aria-label="Önceki bölüm" className={ICON_PILL}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <span aria-hidden="true" />
        )}
        {nextHref ? (
          <Link href={nextHref} aria-label="Sonraki bölüm" className={ICON_PILL}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        title={title}
        path={path}
        anime={anime}
      />
    </>
  );
}
