"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ensureDevice, isE2eeSupported } from "@/lib/community/e2ee/client";

interface Conversation {
  id: string;
  peer: { id: string; username: string | null };
  isRequest: boolean;
  unread: number;
  lastAt: string;
}

/** Gelen kutusu. Açılışta bu tarayıcının cihaz anahtarı hazırlanır (karşı taraf sana ancak bundan sonra şifreli yazabilir). */
export function MessagesInbox({ userId }: { userId: string }) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [supported, setSupported] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    if (!isE2eeSupported()) {
      setSupported(false);
      return;
    }
    ensureDevice(userId).catch((cause: unknown) => {
      setError((cause as Error).message === "too_many_devices" ? "Çok fazla cihazın var. Ayarlar → Şifreli mesaj cihazları bölümünden eskilerini kaldır." : "Şifreleme anahtarı hazırlanamadı.");
    });
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 20_000);
    return () => clearInterval(timer);
  }, [userId, load]);

  if (!supported) {
    return <p className="rounded-card border border-line bg-surface p-4 text-sm text-muted">Bu tarayıcı şifreli mesajlaşmayı desteklemiyor. Güncel bir tarayıcı kullan.</p>;
  }

  const requests = (items ?? []).filter((item) => item.isRequest);
  const chats = (items ?? []).filter((item) => !item.isRequest);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">Mesajların uçtan uca şifrelidir: içeriği yalnızca sen ve karşı taraf okuyabilir; sunucu okuyamaz.</p>
      <Link href="/mesajlar/yeni" className="flex h-12 items-center justify-center rounded-full bg-accent font-semibold text-accent-fg">
        Yeni mesaj
      </Link>

      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}

      {requests.length > 0 ? (
        <section aria-label="Mesaj istekleri" className="flex flex-col gap-2">
          <h2 className="font-display text-lg font-semibold">Mesaj istekleri ({requests.length})</h2>
          <ConversationList items={requests} />
        </section>
      ) : null}

      <section aria-label="Sohbetler" className="flex flex-col gap-2">
        <h2 className="font-display text-lg font-semibold">Sohbetler</h2>
        {items === null && !error ? <p className="text-sm text-muted">Yükleniyor…</p> : null}
        {items !== null && chats.length === 0 ? <p className="text-sm text-muted">Henüz sohbetin yok.</p> : null}
        <ConversationList items={chats} />
      </section>
    </div>
  );
}

function ConversationList({ items }: { items: Conversation[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.id}>
          <Link href={`/mesajlar/${item.id}`} className="flex items-center gap-3 rounded-card border border-line bg-surface p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 font-semibold uppercase">{(item.peer.username ?? "?").slice(0, 1)}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">@{item.peer.username ?? "kullanıcı"}</span>
            {item.unread > 0 ? (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-fg" aria-label={`${item.unread} okunmamış mesaj`}>
                {item.unread}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
