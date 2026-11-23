"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Inbox, Lock, MoreVertical, Plus, Search, Trash2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";

interface Conversation {
  id: string;
  peer: { id: string; username: string | null };
  isRequest: boolean;
  unread: number;
  lastAt: string;
  lastMessage: { text: string | null; mine: boolean; at: string } | null;
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

/**
 * Gelen kutusu: sohbet satırları kart görünümünde, eylemler tek bir üç nokta menüsünde.
 * Kurulum yok: cihaz anahtarı üretilmez, cihaz sınırı yoktur; sohbet listesi açılır açılmaz hazırdır.
 */
export function MessagesInbox({ userId }: { userId: string }) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "requests">("all");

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
    const list = items ?? [];
    return list.filter((item) => {
      if (filter === "unread" && item.unread === 0) return false;
      if (filter === "requests" && !item.isRequest) return false;
      if (!needle) return true;
      const name = (item.peer.username ?? "kullanıcı").toLocaleLowerCase("tr");
      const last = item.lastMessage?.text?.toLocaleLowerCase("tr") ?? "";
      return name.includes(needle) || last.includes(needle);
    });
  }, [items, filter, needle]);

  const requests = matches.filter((item) => item.isRequest);
  const chats = matches.filter((item) => !item.isRequest);
  const loading = items === null && !error;
  const unreadTotal = (items ?? []).reduce((sum, item) => sum + (item.unread > 0 ? 1 : 0), 0);
  const requestTotal = (items ?? []).filter((item) => item.isRequest).length;
  const emptyResult = items !== null && matches.length === 0 && (items.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-2.5 px-1 text-[0.8rem] leading-relaxed text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Sohbetlerin yalnızca sen ve karşı taraf tarafından okunabilir. Birine yazmak için
          profilindeki <strong className="font-semibold text-foreground">Mesaj</strong> düğmesini
          kullan.
        </p>
      </div>

      {/* Arama ve süzgeç: çok sohbeti olan kullanıcı için liste taranabilir kalır. */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Sohbetlerde ara</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Kişi veya mesaj ara"
              className="h-11 w-full rounded-lg bg-muted/50 pl-10 pr-9 text-base ring-1 ring-foreground/10 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Aramayı temizle"
                className="press absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </label>
          <Link
            href="/mesajlar/yeni"
            className="press grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
            aria-label="Yeni sohbet başlat"
          >
            <Plus className="size-5" aria-hidden="true" />
          </Link>
        </div>

        <div className="rail gap-1.5">
          {[
            { id: "all" as const, label: "Tümü", count: (items ?? []).length },
            { id: "unread" as const, label: "Okunmamış", count: unreadTotal },
            { id: "requests" as const, label: "İstekler", count: requestTotal },
          ].map((option) => {
            const active = filter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                aria-pressed={active}
                className={
                  active
                    ? "press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary/10 px-3.5 text-sm font-medium text-primary ring-1 ring-primary/25"
                    : "press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium text-muted-foreground ring-1 ring-foreground/8 hover:text-foreground"
                }
              >
                {option.label}
                {option.count > 0 ? <span className="tabular-nums opacity-70">{option.count}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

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

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {requests.length > 0 ? (
        <section aria-label="Mesaj istekleri" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2 className="text-sm font-semibold">Mesaj istekleri</h2>
            <span className="text-xs tabular-nums text-muted-foreground">{requests.length}</span>
          </div>
          <ConversationList items={requests} onDelete={setTarget} />
        </section>
      ) : null}

      <section aria-label="Sohbetler" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-sm font-semibold">Sohbetler</h2>
          {chats.length > 0 ? (
            <span className="text-xs tabular-nums text-muted-foreground">{chats.length} kişi</span>
          ) : null}
        </div>
        {loading ? <RowListSkeleton count={4} /> : null}
        {!loading && chats.length === 0 && requests.length === 0 && !emptyResult ? (
          <EmptyState
            icon={Inbox}
            title="Henüz sohbetin yok"
            description="Bir kullanıcının profilinden mesaj atarak ilk sohbetini başlatabilirsin."
          />
        ) : null}
        <ConversationList items={chats} onDelete={setTarget} />
      </section>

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
    <ul className="stagger divide-y divide-border/60 overflow-hidden rounded-xl bg-card">
      {items.map((item) => {
        const name = item.peer.username ?? "kullanıcı";
        return (
          <li
            key={item.id}
            className="group relative flex items-center gap-1 pr-1 transition-colors hover:bg-muted/25"
          >
            <Link
              href={`/mesajlar/${item.id}`}
              className="press flex min-w-0 flex-1 items-center gap-3 p-3"
            >
              <span
                className="relative grid size-11 shrink-0 place-items-center rounded-full bg-muted text-base font-semibold uppercase text-muted-foreground"
                aria-hidden="true"
              >
                {name.slice(0, 1)}
                {item.unread > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-primary ring-2 ring-card" />
                ) : null}
              </span>

              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[0.92rem] font-semibold">@{name}</span>
                  {item.isRequest ? (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[0.62rem] font-semibold text-muted-foreground">
                      istek
                    </span>
                  ) : null}
                  <span
                    className="ml-auto shrink-0 text-[0.7rem] tabular-nums text-muted-foreground"
                    suppressHydrationWarning
                  >
                    {shortDate(item.lastAt)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">
                    {item.isRequest
                      ? "Sana mesaj göndermek istiyor"
                      : item.lastMessage
                        ? `${item.lastMessage.mine ? "Sen: " : ""}${
                            item.lastMessage.text ?? "Bu mesaj görüntülenemiyor."
                          }`
                        : "Şifreli sohbet"}
                  </span>
                  {item.unread > 0 ? (
                    <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-[0.65rem] font-semibold tabular-nums text-primary-foreground">
                      {item.unread}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>

            <details className="relative shrink-0">
              <summary
                aria-label={`@${name} sohbet seçenekleri`}
                className="press grid size-10 cursor-pointer list-none place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </summary>
              <div className="fade-scale absolute right-0 top-11 z-30 w-44 overflow-hidden rounded-xl bg-popover p-1 ring-1 ring-foreground/10">
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Sohbeti sil
                </button>
              </div>
            </details>

            <ChevronRight
              className="mr-1 hidden size-4 shrink-0 text-muted-foreground sm:block"
              aria-hidden="true"
            />
          </li>
        );
      })}
    </ul>
  );
}
