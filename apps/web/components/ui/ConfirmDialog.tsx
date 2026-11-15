"use client";

import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/core/cn";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  pending?: boolean;
  onConfirm: () => void;
}

/**
 * Geri alınamaz işlemler için onay penceresi (silme, engelleme, ayrılma).
 * Mobilde alttan açılan sayfa, geniş ekranda ortada kart olarak görünür;
 * odak tuzağı/Esc Radix'ten gelir. Onay düğmesi varsayılan olarak odaklanmaz —
 * yanlışlıkla Enter'a basıp silmeyi engellemek için odak "Vazgeç"te kalır.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Sil",
  cancelLabel = "Vazgeç",
  tone = "danger",
  pending = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      hideTitle
      overlayClassName="backdrop-blur-[2px]"
      contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-[var(--radius-sheet)] border border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-card)] sm:pb-5"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 grid size-10 shrink-0 place-items-center rounded-full",
            tone === "danger" ? "bg-danger/12 text-danger" : "bg-accent-soft text-accent",
          )}
          aria-hidden="true"
        >
          <AlertTriangle className="size-5" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-snug">{title}</p>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => onOpenChange(false)}
          className="h-11 flex-1 rounded-full border border-line bg-surface font-semibold text-fg transition-colors hover:bg-surface-2"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={onConfirm}
          className={cn(
            "h-11 flex-1 rounded-full font-semibold text-accent-fg transition-[opacity,transform] active:scale-[0.99] disabled:opacity-60",
            tone === "danger" ? "bg-danger" : "accent-gradient",
          )}
        >
          {pending ? "İşleniyor…" : confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
