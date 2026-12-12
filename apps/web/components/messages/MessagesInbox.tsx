"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  Inbox,
  Lock,
  MessageCircle,
  MoreVertical,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface Conversation {
  id: string;
  peer: { id: string; username: string | null; image: string | null };
  isRequest: boolean;
  unread: number;
  lastAt: string;
  lastMessage: { text: string | null; mine: boolean; at: string } | null;
}

type Filter = "all" | "unread" | "requests";
type Sort = "recent" | "unread";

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

function initialOf(name: string): string {
  return name.slice(0, 1).toLocaleUpperCase("tr");
}

function PeerAvatar({
  name,
  image,
  unread,
}: {
  name: string;
  image: string | null;
  unread: boolean;
}) {
  return (
    <span className="relative shrink-0" aria-hidden="true">
      <span
        className={cn(
          "grid size-12 place-items-center overflow-hidden rounded-full text-base font-bold uppercase",
          unread ? "bg-primary/15 text-primary ring-2 ring-primary/30" : "bg-secondary text-muted-foreground",
        )}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- 48 px avatar
          <img src={image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          initialOf(name)
        )}
      </span>
      {unread ? <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-primary ring-2 ring-card" /> : null}
    </span>
  );
}

/**
 * Gelen kutusu — sohbet listesi.
 *
 * Mobilde tam sayfa, masaüstünde sabit sol panel. Satırın tamamı dokunma alanıdır;
 * avatar, ad, son mesaj ve zaman tek bakışta okunur. Okunmamış satır zemin ve
 * kalın yazıyla ayrılır, mesaj istekleri kendi bölümünde durur.
 */
export function MessagesInbox({ userId, panel = false }: { userId: string; panel?: boolean }) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");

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
    list.sort((a, b) => {
      if (sort === "unread" && (a.unread > 0) !== (b.unread > 0)) return a.unread > 0 ? -1 : 1;
      return Date.parse(b.lastAt) - Date.parse(a.lastAt);
    });
    return list.filter((item) => {
      if (filter === "unread" && item.unread === 0) return false;
      if (filter === "requests" && !item.isRequest) return false;
      if (!needle) return true;
      const name = (item.peer.username ?? "kullanıcı").toLocaleLowerCase("tr");
      const last = item.lastMessage?.text?.toLocaleLowerCase("tr") ?? "";
      return name.includes(needle) || last.includes(needle);
    });
  }, [items, filter, needle, sort]);

  const requests = matches.filter((item) => item.isRequest);
  const chats = matches.filter((item) => !item.isRequest);
  const loading = items === null && !error;
  const unreadTotal = (items ?? []).filter((item) => item.unread > 0 && !item.isRequest).length;
  const unreadMessages = (items ?? []).reduce((sum, item) => sum + (item.isRequest ? 0 : item.unread), 0);
  const requestTotal = (items ?? []).filter((item) => item.isRequest).length;
  const emptyResult = items !== null && matches.length === 0 && items.length > 0;

  return (
    <div className={cn("flex flex-col gap-5", panel && "h-full gap-3 overflow-y-auto p-3")}>
      {panel ? (
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight">Mesajlar</h1>
            <p className="truncate text-xs text-muted-foreground">
              {loading ? "Yükleniyor…" : `${chats.length} sohbet · ${unreadMessages} okunmamış`}
            </p>
          </div>
          <Link
            href="/mesajlar/yeni"
            aria-label="Yeni sohbet"
            className={cn(buttonVariants({ size: "icon" }), "shrink-0")}
          >
            <Plus className="size-4" aria-hidden="true" />
          </Link>
        </header>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="kicker">Gelen kutusu</p>
            <h1 className="mt-1 font-secondary text-[1.75rem] font-bold tracking-[-0.035em] sm:text-[2rem]">Mesajlar</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <MessageCircle className="size-3.5" aria-hidden="true" />
              {loading
                ? "Sohbetler yükleniyor…"
                : (items ?? []).length === 0
                  ? "Henüz sohbetin yok"
                  : `${chats.length} sohbet · ${unreadMessages} okunmamış mesaj`}
            </p>
          </div>
          <Link href="/mesajlar/yeni" className={cn(buttonVariants({ size: "default" }), "shrink-0")}>
            <Plus className="size-4" aria-hidden="true" />
            Yeni sohbet
          </Link>
        </header>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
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
              className="field h-10 w-full pl-9 pr-9 text-base placeholder:text-muted-foreground sm:text-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Aramayı temizle"
                className="press absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => setSort((current) => (current === "recent" ? "unread" : "recent"))}
            aria-label={sort === "recent" ? "Okunmamışları öne al" : "Son mesaja göre sırala"}
            title={sort === "recent" ? "Son mesaja göre sıralı" : "Okunmamışlar önce"}
            className={cn(
              "press-flat grid size-10 shrink-0 place-items-center rounded-control border transition-colors",
              sort === "unread"
                ? "border-primary/35 bg-primary/10 text-primary"
                : "border-border bg-card text-muted-foreground hover:bg-accent",
            )}
          >
            <ArrowDownUp className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {(
            [
              { id: "all" as const, label: "Tümü", count: (items ?? []).length },
              { id: "unread" as const, label: "Okunmamış", count: unreadTotal },
              { id: "requests" as const, label: "İstekler", count: requestTotal },
            ] satisfies { id: Filter; label: string; count: number }[]
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setFilter(option.id)}
              aria-pressed={filter === option.id}
              className="chip h-8 flex-none"
            >
              {option.label}
              {option.count > 0 ? <span className="tabular-nums opacity-70">{option.count}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-control bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {emptyResult ? (
        <EmptyState
          icon={Search}
          title="Eşleşen sohbet yok"
          description={
            query
              ? `“${query}” için kişi ya da mesaj bulunamadı.`
              : "Bu süzgeçte sohbet yok. Tümü sekmesine geçebilirsin."
          }
        />
      ) : null}

      {requests.length > 0 ? (
        <section aria-label="Mesaj istekleri" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 px-0.5">
            <h2 className="text-sm font-semibold">Mesaj istekleri</h2>
            <span className="text-xs tabular-nums text-muted-foreground">{requests.length}</span>
          </div>
          <ConversationList items={requests} onDelete={setTarget} />
        </section>
      ) : null}

      <section aria-label="Sohbetler" className="flex flex-col gap-2">
        {chats.length > 0 || requests.length === 0 ? (
          <div className="flex items-baseline justify-between gap-3 px-0.5">
            <h2 className="text-sm font-semibold">Sohbetler</h2>
            {chats.length > 0 ? (
              <span className="text-xs tabular-nums text-muted-foreground">{chats.length} kişi</span>
            ) : null}
          </div>
        ) : null}

        {loading ? <RowListSkeleton count={4} /> : null}
        {!loading && chats.length === 0 && requests.length === 0 && !emptyResult ? (
          <EmptyState
            icon={Inbox}
            title="Henüz sohbetin yok"
            description="Bir kullanıcının profilinden mesaj atarak ilk sohbetini başlatabilirsin."
            action={
              <Link href="/topluluk" className={buttonVariants({ size: "default" })}>
                Topluluğa git
              </Link>
            }
          />
        ) : null}
        <ConversationList items={chats} onDelete={setTarget} />
      </section>

      {panel ? null : (
        <p className="flex items-start gap-2 px-0.5 pt-1 text-xs leading-relaxed text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Sohbetlerin yalnızca sen ve karşı taraf tarafından okunabilir. Sunucuda şifreli saklanır.
        </p>
      )}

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

function ConversationList({
  items,
  onDelete,
}: {
  items: Conversation[];
  onDelete: (item: Conversation) => void;
}) {
  return (
    <ul className="stagger overflow-hidden rounded-surface border bg-card shadow-surface">
      {items.map((item, index) => {
        const name = item.peer.username ?? "kullanıcı";
        const unread = item.unread > 0;
        return (
          <li
            key={item.id}
            className={cn(
              "group relative flex items-center transition-colors",
              index > 0 && "border-t border-border/60",
              unread ? "bg-primary/[0.045]" : "hover:bg-secondary/40",
            )}
          >
            <Link
              href={`/mesajlar/${item.id}`}
              className="press flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 pr-1 sm:pl-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <PeerAvatar name={name} image={item.peer.image} unread={unread} />

              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span
                    className={cn(
                      "min-w-0 truncate text-[0.9375rem] leading-tight",
                      unread ? "font-bold text-foreground" : "font-semibold",
                    )}
                  >
                    {name}
                  </span>
                  {item.isRequest ? (
                    <span className="shrink-0 rounded-item bg-mikan/15 px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-wide text-mikan">
                      istek
                    </span>
                  ) : null}
                  <span
                    className={cn(
                      "ml-auto shrink-0 text-[0.7rem] tabular-nums",
                      unread ? "font-semibold text-primary" : "text-muted-foreground",
                    )}
                    suppressHydrationWarning
                  >
                    {shortDate(item.lastAt)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-[0.8125rem]",
                      unread ? "font-medium text-foreground/80" : "text-muted-foreground",
                    )}
                  >
                    {item.isRequest
                      ? "Sana mesaj göndermek istiyor"
                      : item.lastMessage
                        ? `${item.lastMessage.mine ? "Sen: " : ""}${item.lastMessage.text ?? "Bu mesaj görüntülenemiyor."}`
                        : "Sohbeti aç, ilk mesajı yaz"}
                  </span>
                  {unread ? (
                    <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[0.68rem] font-bold leading-5 tabular-nums text-primary-foreground">
                      {item.unread > 99 ? "99+" : item.unread}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>

            <details className="relative shrink-0">
              <summary
                aria-label={`${name} sohbet seçenekleri`}
                className="press mr-1 grid size-9 cursor-pointer list-none place-items-center rounded-control text-muted-foreground hover:bg-secondary hover:text-foreground [&::-webkit-details-marker]:hidden"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </summary>
              <div className="fade-scale absolute right-1 top-10 z-30 w-44 overflow-hidden rounded-surface border bg-popover p-1 shadow-float">
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Sohbeti sil
                </button>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
