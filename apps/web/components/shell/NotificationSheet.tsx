"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { relativeTimeTr, summarizeActors, type NotificationGroup } from "@serialanime/shared";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { notificationText } from "@/lib/community/notification-text";
import { useIsClient } from "@/lib/core/use-is-client";

interface NotificationSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMarkedRead: () => void;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; groups: NotificationGroup[] };

/** Mobilde alt sheet, ≥ 768 px'te üst çubuğa bağlı popover. Açılınca son bildirimleri getirir. */
export function NotificationSheet({ open, onOpenChange, onMarkedRead }: NotificationSheetProps) {
  const isClient = useIsClient();
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    if (!open) return;
    setState({ status: "loading" });
    fetch("/api/notifications", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ groups: NotificationGroup[] }>;
      })
      .then((data) => setState({ status: "ready", groups: data.groups.slice(0, 10) }))
      .catch(() => setState({ status: "error" }));
  }, [open]);

  async function markAllRead() {
    if (state.status !== "ready") return;
    setState({ status: "ready", groups: state.groups.map((g) => ({ ...g, read: true })) });
    onMarkedRead();
    try {
      await fetch("/api/notifications/read", { method: "POST" });
    } catch {
      // Sessizce yoksay: bir sonraki açılışta gerçek durum tekrar çekilir.
    }
  }

  const hasUnread = state.status === "ready" && state.groups.some((g) => !g.read);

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
            onClick={() => void markAllRead()}
            disabled={!hasUnread}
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

      <div className="flex-1 overflow-y-auto" aria-live="polite">
        {state.status === "loading" ? (
          <div className="h-32 animate-pulse bg-surface-2" role="status" aria-label="Bildirimler yükleniyor" />
        ) : state.status === "error" ? (
          <p className="p-6 text-center text-sm text-danger">Bildirimler yüklenemedi.</p>
        ) : state.groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-surface-2 text-muted">
              <Bell className="size-6" aria-hidden="true" />
            </span>
            <p className="font-medium">Henüz bildirimin yok</p>
            <p className="text-sm text-muted">
              Biri seni takip ettiğinde ya da gönderine yanıt verdiğinde burada görürsün.
            </p>
          </div>
        ) : (
          <ul>
            {state.groups.map((group) => (
              <li key={group.id} className={group.read ? "" : "bg-accent-soft/40"}>
                <Link href={notificationHref(group)} className="block px-5 py-3">
                  <p className="text-sm">
                    <span className="font-semibold">{summarizeActors(group)}</span> {notificationText(group.type)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{isClient ? relativeTimeTr(group.createdAt) : ""}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="safe-bottom border-t border-line md:pb-0">
        <SheetClose asChild>
          <Link href="/bildirimler" className="block px-5 py-3.5 text-center text-sm font-semibold text-accent">
            Tümünü gör
          </Link>
        </SheetClose>
      </div>
    </Sheet>
  );
}

function notificationHref(group: NotificationGroup): string {
  if (group.targetType === "post" && group.targetId) return `/topluluk/gonderi/${group.targetId}`;
  if (group.type === "follow" || group.type === "follow_accept") {
    return group.actors[0]?.username ? `/u/${group.actors[0].username}` : "/bildirimler";
  }
  if (group.type === "follow_request") return "/ayarlar";
  return "/bildirimler";
}
