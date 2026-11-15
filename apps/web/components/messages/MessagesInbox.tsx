"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ChevronRight, Inbox, Trash2 } from "lucide-react";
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
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}

/**
 * Gelen kutusu. Açılışta bu tarayıcının cihaz anahtarı hazırlanır
 * (karşı taraf sana ancak bundan sonra şifreli yazabilir).
 */
export function MessagesInbox({ userId }: { userId: string }) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  // Tarayıcı desteği render sırasında okunur: sunucuda `true`, istemcide gerçek kontrol.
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
    // İlk yükleme ilk boyamadan SONRA başlar: liste zaten iskeletle çizildi, veri beklerken arayüz donmaz.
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
      <p className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted-foreground">
        Bu tarayıcı şifreli mesajlaşmayı desteklemiyor. Güncel bir tarayıcı kullan.
      </p>
    );
  }

  const requests = (items ?? []).filter((item) => item.isRequest);
  const chats = (items ?? []).filter((item) => !item.isRequest);
  const loading = items === null && !error;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] border border-line bg-surface-2/60 px-3.5 py-3 text-sm text-muted-foreground">
        <Inbox className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
        <p>
          Mesajların uçtan uca şifreli. Birine yazmak için profilindeki <strong className="font-semibold text-fg">Mesaj</strong>{" "}
          düğmesini kullan; sohbet doğrudan <span className="whitespace-nowrap font-mono text-xs">/mesajlar/@kullanıcı</span> adresinde açılır.
        </p>
      </div>

      {keyError ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius-card)] border border-danger/40 bg-danger/10 px-3.5 py-3 text-sm text-danger">
          <p className="min-w-0 flex-1">{keyError}</p>
          <button
            type="button"
            onClick={() => {
              setKeyError(null);
              setKeyAttempt((value) => value + 1);
            }}
            className="h-8 shrink-0 rounded-full border border-danger/40 px-3 text-xs font-semibold transition-colors hover:bg-danger/10"
          >
            Tekrar dene
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {requests.length > 0 ? (
        <section aria-label="Mesaj istekleri" className="flex flex-col gap-2">
          <h2 className="font-display text-base font-bold">Mesaj istekleri ({requests.length})</h2>
          <ConversationList items={requests} onDelete={setTarget} />
        </section>
      ) : null}

      <section aria-label="Sohbetler" className="flex flex-col gap-2">
        <h2 className="font-display text-base font-bold">Sohbetler</h2>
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
          <li key={item.id} className="group relative">
            <Link
              href={`/mesajlar/@${name}`}
              className="card-hover flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3 pr-12"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-base font-bold uppercase text-accent" aria-hidden="true">
                {name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold">@{name}</span>
                  {item.unread > 0 ? (
                    <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-fg" aria-label={`${item.unread} okunmamış mesaj`}>
                      {item.unread}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground" suppressHydrationWarning>
                  {item.isRequest ? "Mesaj isteği" : `Son mesaj · ${shortDate(item.lastAt)}`}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => onDelete(item)}
              aria-label={`@${name} sohbetini sil`}
              className="absolute right-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
