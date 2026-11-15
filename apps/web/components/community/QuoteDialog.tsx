"use client";

import { X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { PostComposer } from "@/components/community/PostComposer";
import type { EmbeddedPost, PostDto } from "@/lib/community/posts";

interface QuoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteOf: EmbeddedPost | null;
  viewer: { name: string; image: string | null; username: string | null } | null;
  onQuoted: (post: PostDto) => void;
}

/** "Alıntıla": alıntılanan gönderi önizlemesiyle açılan yorum penceresi. */
export function QuoteDialog({ open, onOpenChange, quoteOf, viewer, onQuoted }: QuoteDialogProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Gönderiyi alıntıla"
      hideTitle
      overlayClassName="backdrop-blur-[2px]"
      contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[var(--radius-sheet)] border border-line bg-surface shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-card)]"
    >
      <div className="flex items-center gap-2 border-b border-line px-4 py-2 sm:px-5">
        <span className="text-sm font-bold">Alıntıla</span>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="ml-auto grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-surface-2 hover:text-fg"
          aria-label="Kapat"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="overflow-y-auto">
        {quoteOf ? (
          <PostComposer
            viewer={viewer}
            quoteOf={quoteOf}
            placeholder="Yorumunu ekle"
            autoFocus
            onCancel={() => onOpenChange(false)}
            onPosted={(post) => {
              onQuoted(post);
              onOpenChange(false);
            }}
          />
        ) : null}
      </div>
    </Sheet>
  );
}
