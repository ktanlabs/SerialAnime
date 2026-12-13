"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Inbox, Plus, Search, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/core/cn";

interface Conversation {
  id: string;
  peer: { id: string; username: string | null; image: string | null };
  isRequest: boolean;
  unread: number;
  lastAt: string;
  lastMessage: { text: string | null; mine: boolean; at: string } | null;
}

type Filter = "all" | "unread" | "requests";

function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }
  const day = 24 * 3600 * 1000;
  if (today.getTime() - date.getTime() < 7 * day) {
    return date.toLocaleDateString("tr-TR", { weekday: "short" });
  }
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

function PeerAvatar({ name, image, unread }: { name: string; image: string | null; unread: boolean }) {
  return (
    <span className="relative shrink-0" aria-hidden="true">
      <span
        className={cn(
          "grid size-12 place-items-center overflow-hidden rounded-full text-base font-bold uppercase",
          unread ? "bg-primary/15 text-primary" : "bg-secondary text-muted-foreground",
        )}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- 48 px avatar
          <img src={image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          name.slice(0, 1).toLocaleUpperCase("tr")
        )}
      </span>
    </span>
  );
}

/**
 * Gelen kutusu.
 *
 * Tek sütun, tam yükseklik: başlık ve arama sabit, liste kendi içinde kayar. Satırın
 * tamamı dokunma alanıdır; avatar, ad, son mesaj ve saat tek bakışta okunur. Okunmamış
 * satır kalın ad ve sayı rozetiyle ayrılır. Silme onay ister.
 */
export function MessagesInbox({
  userId,
  panel = false,
  mobile = false,
}: {
  userId: string;
  panel?: boolean;
  mobile?: boolean;
}) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/conversations", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setItems(((await response.json()) as { conversations: Conversation[] }).conversations);
      setError(null);
    } catch {
      setError("Konuşmalar yüklenemedi. Biraz sonra tekrar dene.");
    }
  }, []);

  useEffect(() => {
    const kickoff = window.setTimeout(() => void load(), 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 8_000);
    return () => {
      window.clearTimeout(kickoff);
      clearInterval(timer);
    };
  }, [userId, load]);

  async function remove() {
    if (!target) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/conversations/${target.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setItems((current) => (current ?? []).filter((item) => item.id !== target.id));
      setTarget(null);
    } catch {
      setError("Sohbet silinemedi. Tekrar dene.");
    } finally {
      setDeleting(false);
    }
  }

  const needle = query.trim().toLocaleLowerCase("tr");
  const matches = useMemo(() => {
    const list = [...(items ?? [])];
    list.sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt));
    return list.filter((item) => {
      if (filter === "unread" && item.unread === 0) return false;
      if (filter === "requests" && !item.isRequest) return false;
      if (!needle) return true;
      const name = (item.peer.username ?? "kullanıcı").toLocaleLowerCase("tr");
      const last = item.lastMessage?.text?.toLocaleLowerCase("tr") ?? "";
      return name.includes(needle) || last.includes(needle);
    });
  }, [items, filter, needle]);

  const loading = items === null && !error;
  const unreadCount = (items ?? []).filter((item) => item.unread > 0 && !item.isRequest).length;
  const requestCount = (items ?? []).filter((item) => item.isRequest).length;
  const emptyResult = items !== null && matches.length === 0 && items.length > 0;

  const tabs: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "Tümü", count: (items ?? []).length },
    { id: "unread", label: "Okunmamış", count: unreadCount },
    { id: "requests", label: "İstekler", count: requestCount },
  ];

  return (
    <div
      className={cn(
        "flex h-full min-h-0 flex-col bg-card",
        panel || mobile ? "overflow-hidden" : "overflow-visible",
        !panel && !mobile && "gap-4",
      )}
    >
      <div className={cn("shrink-0", panel || mobile ? "px-3 pb-2 pt-3" : "px-0")}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className={cn("font-bold tracking-tight", panel ? "text-lg" : "text-2xl")}>Mesajlar</h1>
            <p className="truncate text-xs text-muted-foreground">
              {loading ? "Yükleniyor…" : unreadCount > 0 ? `${unreadCount} sohbette okunmamış mesaj` : "Tüm mesajlar okundu"}
            </p>
          </div>
          <Link
            href="/mesajlar/yeni"
            aria-label="Yeni sohbet"
            className="press grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-5" aria-hidden="true" />
          </Link>
        </div>

        <label className="relative mt-3 block">
          <span className="sr-only">Sohbetlerde ara</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Kişi veya mesaj ara"
            className="field h-10 w-full rounded-full pl-9 pr-9 text-base placeholder:text-muted-foreground sm:text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Aramayı temizle"
              className="press absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </label>

        <div role="tablist" aria-label="Sohbet süzgeci" className="mt-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-semibold transition-colors",
                filter === tab.id
                  ? "bg-primary/12 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.count > 0 ? <span className="tabular-nums opacity-60">{tab.count}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mx-3 mb-2 shrink-0 rounded-control bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", panel || mobile ? "" : "rounded-surface border bg-card")}>
        {loading ? (
          <div className="p-3">
            <RowListSkeleton count={5} />
          </div>
        ) : null}

        {emptyResult ? (
          <div className="p-4">
            <EmptyState
              icon={Search}
              title="Eşleşen sohbet yok"
              description={query ? `“${query}” için sonuç bulunamadı.` : "Bu süzgeçte sohbet yok."}
            />
          </div>
        ) : null}

        {!loading && !emptyResult && matches.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Inbox}
              title="Henüz sohbetin yok"
              description="Bir kullanıcının profilinden mesaj atarak ilk sohbetini başlatabilirsin."
            />
          </div>
        ) : null}

        <ul aria-label="Sohbetler" className="flex flex-col">
          {matches.map((item) => {
            const name = item.peer.username ?? "kullanıcı";
            const unread = item.unread > 0;
            return (
              <li key={item.id} className="group/row relative flex items-center border-b border-border/50 last:border-b-0">
                <Link
                  href={`/mesajlar/${item.id}`}
                  className="focus-visible:ring-inset flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 transition-colors hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <PeerAvatar name={name} image={item.peer.image} unread={unread} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[0.9375rem] leading-tight",
                          unread ? "font-bold" : "font-semibold",
                        )}
                      >
                        {name}
                      </span>
                      <span className="shrink-0 text-[0.7rem] tabular-nums text-muted-foreground" suppressHydrationWarning>
                        {shortDate(item.lastAt)}
                      </span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[0.8125rem]",
                          unread ? "font-medium text-foreground/85" : "text-muted-foreground",
                        )}
                      >
                        {item.isRequest
                          ? "Sana mesaj göndermek istiyor"
                          : item.lastMessage
                            ? `${item.lastMessage.mine ? "Sen: " : ""}${item.lastMessage.text ?? "Bu mesaj görüntülenemiyor."}`
                            : "Sohbeti aç, ilk mesajı yaz"}
                      </span>
                      {unread ? (
                        <span
                          aria-label={`${item.unread} okunmamış mesaj`}
                          className="grid min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[0.68rem] font-bold leading-5 tabular-nums text-primary-foreground"
                        >
                          {item.unread > 99 ? "99+" : item.unread}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={() => setTarget(item)}
                  aria-label={`${name} sohbetini sil`}
                  className="press mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/row:opacity-100"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
        title="Sohbeti sil?"
        description={`@${target?.peer.username ?? "kullanıcı"} ile sohbet listeden kaldırılır. Karşı taraf da silerse mesajlar kalıcı olarak yok olur.`}
        confirmLabel="Sohbeti sil"
        pending={deleting}
        onConfirm={() => void remove()}
      />
    </div>
  );
}
