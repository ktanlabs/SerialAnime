"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ChevronRight, Inbox, Lock, MoreVertical, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { describeE2eeError, ensureDevice, isE2eeSupported } from "@/lib/community/e2ee/client";

interface Conversation {
  id: string;
  peer: { id: string; username: string | null };
  isRequest: boolean;
  unread: number;
  lastAt: string;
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
 * Açılışta bu tarayıcının cihaz anahtarı hazırlanır (karşı taraf sana ancak bundan sonra yazabilir).
 */
export function MessagesInbox({ userId }: { userId: string }) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const supported = useSyncExternalStore(
    () => () => undefined,
    () => isE2eeSupported(),
    () => true,
  );
  const [error, setError] = useState<string | null>(null);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyAttempt, setKeyAttempt] = useState(0);
  const [target, setTarget] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    if (!supported) return;
    let alive = true;
    ensureDevice(userId)
      .then(() => {
        if (alive) setKeyError(null);
      })
      .catch((cause: unknown) => {
        if (alive) setKeyError(describeE2eeError(cause));
      });
    const kickoff = window.setTimeout(() => void load(), 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 8_000);
    return () => {
      alive = false;
      window.clearTimeout(kickoff);
      clearInterval(timer);
    };
  }, [userId, load, supported, keyAttempt]);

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

  if (!supported) {
    return (
      <div className="rounded-xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">
        Bu tarayıcı şifreli mesajlaşmayı desteklemiyor. Güncel bir tarayıcı kullan.
      </div>
    );
  }

  const requests = (items ?? []).filter((item) => item.isRequest);
  const chats = (items ?? []).filter((item) => !item.isRequest);
  const loading = items === null && !error;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-2.5 rounded-xl bg-muted/60 px-3.5 py-3 text-[0.8rem] leading-relaxed text-muted-foreground ring-1 ring-foreground/5">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          Sohbetler uçtan uca şifreli. Birine yazmak için profilindeki{" "}
          <strong className="font-semibold text-foreground">Mesaj</strong> düğmesini kullan.
        </p>
      </div>

      {keyError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-destructive/10 px-3.5 py-3 text-sm text-destructive ring-1 ring-destructive/30"
        >
          <p className="min-w-0 flex-1">{keyError}</p>
          <button
            type="button"
            onClick={() => {
              setKeyError(null);
              setKeyAttempt((value) => value + 1);
            }}
            className="h-9 shrink-0 rounded-lg border border-destructive/40 px-3 text-xs font-semibold transition-colors hover:bg-destructive/10"
          >
            Tekrar dene
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {requests.length > 0 ? (
        <section aria-label="Mesaj istekleri" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold">Mesaj istekleri</h2>
            <span className="text-xs tabular-nums text-muted-foreground">{requests.length}</span>
          </div>
          <ConversationList items={requests} onDelete={setTarget} />
        </section>
      ) : null}

      <section aria-label="Sohbetler" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">Sohbetler</h2>
          {chats.length > 0 ? (
            <span className="text-xs tabular-nums text-muted-foreground">{chats.length} kişi</span>
          ) : null}
        </div>
        {loading ? <RowListSkeleton count={4} /> : null}
        {!loading && chats.length === 0 && requests.length === 0 ? (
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

function ConversationList({ items, onDelete }: { items: Conversation[]; onDelete: (item: Conversation) => void }) {
  return (
    <ul className="stagger flex flex-col gap-2">
      {items.map((item) => {
        const name = item.peer.username ?? "kullanıcı";
        return (
          <li
            key={item.id}
            className="group relative flex items-center gap-1 rounded-xl bg-card pr-1 ring-1 ring-foreground/10 transition-colors hover:ring-foreground/20"
          >
            <Link href={`/mesajlar/${item.id}`} className="press flex min-w-0 flex-1 items-center gap-3 p-3">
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
                  <span className="ml-auto shrink-0 text-[0.7rem] tabular-nums text-muted-foreground" suppressHydrationWarning>
                    {shortDate(item.lastAt)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">{item.isRequest ? "Sana mesaj göndermek istiyor" : "Şifreli sohbet"}</span>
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

            <ChevronRight className="mr-1 hidden size-4 shrink-0 text-muted-foreground sm:block" aria-hidden="true" />
          </li>
        );
      })}
    </ul>
  );
}
