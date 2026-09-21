"use client";

import Link from "next/link";
import { Bell, X } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";

interface NotificationSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Faz 0: yalnızca kabuk ve boş durum. Bildirim verisi ve realtime akışı Faz 4–5'te bağlanır.
 * Mobilde alt sheet, ≥ 768 px'te üst çubuğa bağlı popover olarak açılır.
 */
export function NotificationSheet({ open, onOpenChange }: NotificationSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Bildirimler"
      hideTitle
      overlayClassName="md:bg-transparent"
      contentClassName={[
        "sheet-popover flex max-h-[85dvh] flex-col bg-surface text-fg shadow-xl",
        "inset-x-0 bottom-0 rounded-t-sheet",
        "md:inset-x-auto md:bottom-auto md:right-4 md:w-96 md:rounded-card md:border md:border-line",
        "md:top-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.5rem)]",
      ].join(" ")}
    >
      <div className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2">
        <h2 className="font-display text-lg font-semibold">Bildirimler</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled
            className="rounded-full px-3 py-2 text-sm font-medium text-accent disabled:text-muted"
          >
            Tümünü okundu yap
          </button>
          <SheetClose asChild>
            <IconButton label="Kapat">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </SheetClose>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 px-6 py-10 text-center" aria-live="polite">
        <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-muted">
          <Bell className="size-6" aria-hidden="true" />
        </span>
        <p className="font-medium">Henüz bildirimin yok</p>
        <p className="text-sm text-muted">
          Biri seni takip ettiğinde ya da gönderine yanıt verdiğinde burada görürsün.
        </p>
      </div>

      <div className="safe-bottom border-t border-line md:pb-0">
        <SheetClose asChild>
          <Link
            href="/bildirimler"
            className="block px-5 py-3.5 text-center text-sm font-semibold text-accent"
          >
            Tümünü gör
          </Link>
        </SheetClose>
      </div>
    </Sheet>
  );
}
