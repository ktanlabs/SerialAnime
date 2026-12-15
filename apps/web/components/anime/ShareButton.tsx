"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { ShareDialog } from "@/components/share/ShareDialog";
import type { AnimeCard } from "@/lib/catalog/anime-card";
import { cn } from "@/lib/core/cn";

interface ShareButtonProps {
  title: string;
  path: string;
  className?: string;
  compact?: boolean;
  anime?: AnimeCard | null;
}

export function ShareButton({ title, path, className, compact = false, anime = null }: ShareButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={compact ? "Paylaş" : undefined}
        className={cn(
          "press inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-control border bg-secondary text-[0.8125rem] font-semibold text-foreground transition-colors hover:bg-accent",
          compact ? "w-10 px-0" : "px-4",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          className,
        )}
      >
        <Share2 className="size-4" aria-hidden="true" />
        {compact ? null : "Paylaş"}
      </button>
      <ShareDialog open={open} onOpenChange={setOpen} title={title} path={path} anime={anime} />
    </>
  );
}