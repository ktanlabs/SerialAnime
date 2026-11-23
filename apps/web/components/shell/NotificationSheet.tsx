"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, CheckCheck, Sparkles, X } from "lucide-react";
import {
  relativeTimeTr,
  summarizeActors,
  type NotificationGroup,
  type NotificationItem,
} from "@serialanime/shared";
import { NotificationLink } from "@/components/community/NotificationLink";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { notificationText } from "@/lib/community/notification-text";
import { useIsClient } from "@/lib/core/use-is-client";
import { cn } from "@/lib/core/cn";

interface NotificationSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMarkedRead: () => void;
}

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  /** `unreadCount` uçtan gelir: 24 satırlık pencere dışındaki okunmamışlar da sayıya dahildir. */
  | { status: "ready"; groups: NotificationItem[]; unreadCount: number };

function AvatarStack({ group }: { group: NotificationGroup }) {
  const actors = group.actors.slice(0, 3);
  if (actors.length === 0) {
    return (
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-primary" aria-hidden="true">
        <Bell className="size-4" />
      </span>
    );
  }
  return (
    <span className="flex shrink-0 -space-x-2.5" aria-hidden="true">
      {actors.map((actor, index) => (
        <span
          key={actor.id}
          className="relative grid size-9 place-items-center overflow-hidden rounded-full border-2 border-background bg-muted text-xs font-bold text-primary"
          style={{ zIndex: actors.length - index }}
        >
          {actor.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- 36px avatar
            <img src={actor.image} alt="" className="size-full object-cover" />
          ) : (
            (actor.username ?? "?").charAt(0).toLocaleUpperCase("tr")
          )}
        </span>
      ))}
    </span>
  );
}

function groupDay(group: NotificationGroup): "new" | "earlier" {
  const created = Date.parse(group.createdAt);
  return Number.isFinite(created) && Date.now() - created < 24 * 3600 * 1000 ? "new" : "earlier";
}

/**
 * Mobilde tam genişlik alt sayfa, masaüstünde üst çubuğa bağlı popover.
 * Okunmamışlar üstte ve vurgulu; satırlar avatar yığını + tek cümlelik özetle taranabilir.
 */
export function NotificationSheet({ open, onOpenChange, onMarkedRead }: NotificationSheetProps) {
  const router = useRouter();
  const isClient = useIsClient();
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    if (!open) return;
    fetch("/api/notifications", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ groups: NotificationItem[]; unreadCount?: number }>;
      })
      .then((data) => {
        const groups = data.groups.slice(0, 24);
        setState({
          status: "ready",
          groups,
          unreadCount: data.unreadCount ?? groups.filter((group) => !group.read).length,
        });
      })
      .catch(() => setState({ status: "error" }));
  }, [open]);

  async function markAllRead() {
    if (state.status !== "ready") return;
    setState({
      status: "ready",
      groups: state.groups.map((group) => ({ ...group, read: true })),
      unreadCount: 0,
    });
    onMarkedRead();
    try {
      await fetch("/api/notifications/read", { method: "POST" });
    } catch {
      // Bir sonraki açılışta gerçek durum tekrar çekilir.
    }
    // Açık sayfa (ör. /bildirimler) okundu durumunu kendi sunucu çıktısında taşır: bayat kalmasın.
    router.refresh();
  }

  const hasUnread = state.status === "ready" && state.groups.some((group) => !group.read);
  const unreadCount = state.status === "ready" ? state.unreadCount : 0;
  const fresh = state.status === "ready" ? state.groups.filter((group) => groupDay(group) === "new") : [];
  const earlier = state.status === "ready" ? state.groups.filter((group) => groupDay(group) === "earlier") : [];

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Bildirimler"
      hideTitle
      overlayClassName="md:bg-transparent"
      contentClassName={[
        "sheet-popover flex max-h-[88dvh] flex-col overflow-hidden border-border bg-card text-foreground shadow-float",
        "inset-x-0 bottom-0 rounded-t-[1.75rem] border-t",
        "md:inset-x-auto md:bottom-auto md:right-4 md:w-[24rem] md:rounded-xl md:border",
        "md:top-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.5rem)]",
      ].join(" ")}
    >
      <div className="relative overflow-hidden border-b border-border">
        <div className="accent-gradient absolute inset-x-0 top-0 h-24 opacity-20" aria-hidden="true" />
        <div className="relative px-4 pb-3 pt-2 sm:px-5">
          <span className="mx-auto mb-2 block h-1 w-10 rounded-full bg-input md:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-primary" aria-hidden="true">
                <Bell className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-bold leading-tight">Bildirimler</h2>
                <p className="text-xs text-muted-foreground">
                  {unreadCount > 0 ? `${unreadCount} yeni bildirim` : "Hepsi okundu"}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => void markAllRead()}
                disabled={!hasUnread}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-accent-soft disabled:text-muted-foreground disabled:hover:bg-transparent"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                Okundu
              </button>
              <SheetClose asChild>
                <IconButton label="Kapat">
                  <X className="size-5" aria-hidden="true" />
                </IconButton>
              </SheetClose>
            </div>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-live="polite">
        {state.status === "loading" ? (
          <div className="space-y-2 p-3" role="status" aria-label="Bildirimler yükleniyor">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-16 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : state.status === "error" ? (
          <p className="p-6 text-center text-sm text-destructive">Bildirimler yüklenemedi. Sayfayı yenileyip tekrar dene.</p>
        ) : state.groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-muted text-muted-foreground">
              <Sparkles className="size-6" aria-hidden="true" />
            </span>
            <p className="text-base font-bold">Henüz bildirimin yok</p>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Biri seni takip ettiğinde, gönderini beğendiğinde ya da yanıt verdiğinde burada görürsün.
            </p>
          </div>
        ) : (
          <div className="p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] sm:p-3">
            {fresh.length > 0 ? <NotificationGroupList title="Yeni" groups={fresh} onNavigate={() => onOpenChange(false)} isClient={isClient} /> : null}
            {earlier.length > 0 ? (
              <NotificationGroupList title="Daha önce" groups={earlier} onNavigate={() => onOpenChange(false)} isClient={isClient} />
            ) : null}
          </div>
        )}
      </div>

      <div className="safe-bottom border-t border-border bg-card/95 p-2.5 md:pb-2.5">
        <SheetClose asChild>
          <Link
            href="/bildirimler"
            className="flex h-11 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-primary transition-colors hover:bg-accent-soft"
          >
            Tüm bildirimleri gör
          </Link>
        </SheetClose>
      </div>
    </Sheet>
  );
}

function NotificationGroupList({
  title,
  groups,
  onNavigate,
  isClient,
}: {
  title: string;
  groups: NotificationItem[];
  onNavigate: () => void;
  isClient: boolean;
}) {
  return (
    <section className="mb-2 last:mb-0" aria-label={title}>
      <p className="px-2 pb-1 pt-1 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      <ul className="flex flex-col gap-1">
        {groups.map((group) => (
          <li key={group.id}>
            <NotificationLink
              href={notificationHref(group)}
              targetId={group.targetType === "post" ? group.targetId : null}
              onNavigate={onNavigate}
              className={cn(
                "flex items-start gap-3 rounded-2xl px-2.5 py-2.5 transition-colors",
                group.read ? "hover:bg-muted/70" : "bg-accent-soft/50 hover:bg-accent-soft/70",
              )}
            >
              <AvatarStack group={group} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug">
                  <span className="font-semibold">{summarizeActors(group)}</span>{" "}
                  <span className="text-foreground/85">{notificationText(group.type)}</span>
                </span>
                <span className="mt-1 flex items-center gap-2 text-[0.7rem] text-muted-foreground">
                  {isClient ? relativeTimeTr(group.createdAt) : ""}
                  {!group.read ? <span className="size-1.5 rounded-full bg-primary" aria-label="Okunmadı" /> : null}
                </span>

                {/* Bildirimin konusu olan gönderi: satırın kendisi link, bu blok bağlam verir. */}
                {group.target ? (
                  <span className="mt-1.5 flex flex-col gap-0.5 rounded-lg bg-background/70 px-2 py-1.5 text-[0.72rem] leading-relaxed ring-1 ring-foreground/6">
                    {group.target.body ? (
                      <span className="line-clamp-2 text-foreground/80">{group.target.body}</span>
                    ) : null}
                    <span className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
                      {group.target.authorUsername ? <span>@{group.target.authorUsername}</span> : null}
                      {group.target.replyCount > 0 ? (
                        <span className="tabular-nums">{group.target.replyCount} yanıt</span>
                      ) : null}
                      <span className="ml-auto font-semibold text-primary">
                        {group.type === "reply" ? "Yanıtı aç" : "Gönderiyi aç"}
                      </span>
                    </span>
                  </span>
                ) : null}
              </span>
            </NotificationLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

function notificationHref(group: NotificationGroup): string {
  if (group.targetType === "post" && group.targetId) return `/topluluk/gonderi/${group.targetId}`;
  if (group.type === "follow" || group.type === "follow_accept") {
    return group.actors[0]?.username ? `/u/${group.actors[0].username}` : "/bildirimler";
  }
  if (group.type === "follow_request") return "/ayarlar?bolum=gizlilik";
  if (group.type === "streak") return "/anime";
  return "/bildirimler";
}
