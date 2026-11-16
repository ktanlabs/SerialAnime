"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Lock, MessageCircle, MoreVertical, Send, ShieldCheck, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/core/cn";
import {
  computeSafetyNumber,
  decryptMessages,
  describeE2eeError,
  ensureDevice,
  E2eeError,
  isE2eeSupported,
  sendEncrypted,
  type DecryptedMessage,
  type ServerMessage,
} from "@/lib/community/e2ee/client";

interface Detail {
  id: string;
  peer: { id: string; username: string | null };
  isRequest: boolean;
  peerPending: boolean;
}

const MAX_LENGTH = 2000;
const SEND_ERRORS: Record<string, string> = {
  peer_no_devices: "Bu kullanıcı henüz şifreli mesajları etkinleştirmedi (mesajlar sayfasını bir kez açmalı). Daha sonra tekrar dene.",
  request_pending: "Karşı taraf isteğini kabul edene kadar en fazla 3 mesaj gönderebilirsin.",
  rate_limited: "Çok hızlı mesaj gönderiyorsun. Biraz bekle.",
  blocked: "Bu kullanıcıya mesaj gönderemezsin.",
  age_restricted: "Güvenlik nedeniyle 18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır.",
  muted: "Hesabın susturulduğu için mesaj gönderemezsin.",
  feature_disabled: "Mesajlaşma şu an geçici olarak kapalı.",
  invalid_envelope: "Şifreleme anahtarların güncel değil. Sayfayı yenileyip tekrar dene.",
  too_many_devices: "Çok fazla cihazın var. Ayarlar'dan eskilerini kaldır.",
};

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function dayKey(iso: string): string {
  return new Date(iso).toDateString();
}

/** Gün ayırıcısı: bugün / dün / "12 Kasım 2026". */
function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Bugün";
  if (date.toDateString() === yesterday.toDateString()) return "Dün";
  return date.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Tek sohbet.
 *
 * Üstte sabit sohbet başlığı (kim, şifreli mi, seçenekler), ortada balonlar,
 * altta klavyenin üstünde kalan yazma alanı. Güvenlik kodu katlanır duruyor;
 * günlük akışı bölmüyor.
 */
export function ConversationThread({ conversationId, userId }: { conversationId: string; userId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [messages, setMessages] = useState<DecryptedMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [safety, setSafety] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<DecryptedMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const router = useRouter();
  const lastSeq = useRef(0);
  const deviceRef = useRef<Awaited<ReturnType<typeof ensureDevice>> | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);

  const pull = useCallback(async () => {
    const device = deviceRef.current;
    if (!device) return;
    for (let guard = 0; guard < 10; guard++) {
      const response = await fetch(`/api/conversations/${conversationId}/messages?after=${lastSeq.current}`, { cache: "no-store" });
      if (!response.ok) return;
      const rows = ((await response.json()) as { messages: ServerMessage[] }).messages;
      if (rows.length === 0) return;
      const decrypted = await decryptMessages(rows, conversationId, userId, device);
      lastSeq.current = Math.max(lastSeq.current, ...rows.map((row) => row.seq));
      setMessages((current) => [...current, ...decrypted.filter((item) => !current.some((existing) => existing.id === item.id))]);
      void fetch(`/api/conversations/${conversationId}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seq: lastSeq.current }),
      }).catch(() => undefined);
      if (rows.length < 100) return;
    }
  }, [conversationId, userId]);

  useEffect(() => {
    let alive = true;
    async function start() {
      if (!isE2eeSupported()) {
        setFatal("Bu tarayıcı şifreli mesajlaşmayı desteklemiyor.");
        return;
      }
      try {
        const response = await fetch(`/api/conversations/${conversationId}`, { cache: "no-store" });
        if (!response.ok) {
          setFatal("Konuşma bulunamadı veya artık erişemiyorsun.");
          return;
        }
        const data = (await response.json()) as { conversation: Detail };
        if (!alive) return;
        setDetail(data.conversation);
        deviceRef.current = await ensureDevice(userId);
        await pull();
        computeSafetyNumber(userId, data.conversation.peer.id)
          .then((code) => alive && setSafety(code))
          .catch(() => undefined);
      } catch (cause) {
        setFatal(describeE2eeError(cause));
      }
    }
    void start();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, 2000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [conversationId, userId, pull]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || sending || !detail) return;
    setSending(true);
    setError(null);
    try {
      await sendEncrypted({ conversationId, myUserId: userId, peerUserId: detail.peer.id, text });
      setDraft("");
      await pull();
      draftRef.current?.focus();
    } catch (cause) {
      setError(
        cause instanceof E2eeError
          ? describeE2eeError(cause)
          : SEND_ERRORS[(cause as Error).message] ?? "Mesaj gönderilemedi. Tekrar dene.",
      );
    } finally {
      setSending(false);
    }
  }

  async function respond(accept: boolean) {
    const response = await fetch(`/api/conversations/${conversationId}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    if (!response.ok) return setError("İşlem yapılamadı. Tekrar dene.");
    if (accept) setDetail((current) => (current ? { ...current, isRequest: false } : current));
    else router.push("/mesajlar");
  }

  async function removeMessage() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages/${pendingDelete.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setMessages((current) => current.filter((message) => message.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch {
      setError("Mesaj silinemedi. Tekrar dene.");
    } finally {
      setDeleting(false);
    }
  }

  async function leaveConversation() {
    setDeleting(true);
    try {
      const response = await fetch(`/api/conversations/${conversationId}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      router.push("/mesajlar");
    } catch {
      setError("Sohbet silinemedi. Tekrar dene.");
      setDeleting(false);
    }
  }

  /** Gün gruplarına ayır: araya tarih ayırıcısı girmesi için. */
  const groups = useMemo(() => {
    const result: { key: string; label: string; items: DecryptedMessage[] }[] = [];
    for (const message of messages) {
      const key = dayKey(message.createdAt);
      const last = result[result.length - 1];
      if (last && last.key === key) last.items.push(message);
      else result.push({ key, label: dayLabel(message.createdAt), items: [message] });
    }
    return result;
  }, [messages]);

  const peerName = detail?.peer.username ?? "kullanıcı";

  return (
    <div className="flex min-h-[calc(100dvh-var(--header-h)-var(--tabbar-h)-3rem)] flex-col gap-3">
      <header className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.25rem)] z-20 flex items-center gap-1.5 rounded-xl bg-card/95 py-1.5 pl-1 pr-1.5 ring-1 ring-foreground/10 backdrop-blur-md">
        <Link
          href="/mesajlar"
          aria-label="Mesajlara dön"
          className="press grid size-10 shrink-0 place-items-center rounded-lg text-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>

        {detail ? (
          <Link href={`/u/${peerName}`} className="press flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 hover:bg-muted/60">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-semibold uppercase text-muted-foreground"
              aria-hidden="true"
            >
              {peerName.slice(0, 1)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[0.92rem] font-semibold leading-tight">@{peerName}</span>
              <span className="flex items-center gap-1 text-[0.68rem] font-medium text-muted-foreground">
                <Lock className="size-2.5" aria-hidden="true" /> uçtan uca şifreli
              </span>
            </span>
          </Link>
        ) : (
          <div className="flex flex-1 items-center gap-2.5 p-1">
            <Skeleton className="size-9 rounded-full" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          </div>
        )}

        <div className="relative shrink-0">
          <IconButton
            label="Sohbet seçenekleri"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            className="size-10 rounded-lg"
          >
            <MoreVertical className="size-5" aria-hidden="true" />
          </IconButton>
          {menuOpen ? (
            <>
              <button
                type="button"
                aria-label="Menüyü kapat"
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-20 cursor-default"
              />
              <div className="fade-scale absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-xl bg-popover p-1 ring-1 ring-foreground/10" data-state="open">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmLeave(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Sohbeti sil
                </button>
              </div>
            </>
          ) : null}
        </div>
      </header>

      {fatal ? (
        <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive ring-1 ring-destructive/30">
          {fatal}
        </p>
      ) : null}

      <details className="group rounded-xl bg-card/70 px-3 py-2.5 text-sm ring-1 ring-foreground/8">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
          <ShieldCheck className="size-4 text-success" aria-hidden="true" />
          Güvenlik kodu
          <span className="ml-auto text-xs font-medium text-muted-foreground group-open:hidden">Göster</span>
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Bu sohbetin içeriğini yalnızca sen ve karşı taraf okuyabilir. Kodu başka bir kanaldan karşılaştır; değişirse yeni
          bir cihaz eklenmiş olabilir.
        </p>
        <p className="mt-2 font-mono text-[0.95rem] tracking-[0.15em]">{safety ?? "hesaplanıyor…"}</p>
      </details>

      {detail?.isRequest ? (
        <div className="flex flex-col gap-2.5 rounded-xl bg-accent px-3.5 py-3 text-sm ring-1 ring-primary/20">
          <p>
            <strong className="font-semibold">@{peerName}</strong> sana mesaj isteği gönderdi. Kabul edersen konuşma açılır;
            reddedersen konuşma silinir.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void respond(true)}
              className="h-10 flex-1 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground sm:flex-none"
            >
              Kabul et
            </button>
            <button
              type="button"
              onClick={() => void respond(false)}
              className="h-10 flex-1 rounded-lg bg-card px-4 text-sm font-medium ring-1 ring-foreground/10 sm:flex-none"
            >
              Reddet
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col gap-4" aria-live="polite">
        {detail && messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-14 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-accent text-primary" aria-hidden="true">
              <MessageCircle className="size-6" />
            </span>
            <div>
              <p className="text-base font-semibold">Sohbet burada başlıyor</p>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">
                @{peerName} kişisine ilk mesajını yaz. Mesajların uçtan uca şifreli gönderilir.
              </p>
            </div>
          </div>
        ) : null}

        {groups.map((group) => (
          <section key={group.key} aria-label={group.label} className="flex flex-col gap-2">
            <p className="mx-auto rounded-full bg-muted px-2.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
              {group.label}
            </p>
            <ul className="flex flex-col gap-1">
              {group.items.map((message, index) => {
                const previous = group.items[index - 1];
                const sameAuthor = previous?.mine === message.mine;
                return (
                  <li
                    key={message.id}
                    className={cn("group/msg pop-in flex items-end gap-1.5", message.mine ? "justify-end" : "justify-start")}
                  >
                    {message.mine ? (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(message)}
                        aria-label="Mesajı sil"
                        className="order-1 mb-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-destructive focus-visible:opacity-100 group-hover/msg:opacity-100 max-md:opacity-60"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    ) : null}
                    <div
                      className={cn(
                        "max-w-[84%] px-3.5 py-2 text-[0.94rem] leading-relaxed sm:max-w-[75%]",
                        message.mine
                          ? "bg-primary text-primary-foreground"
                          : "bg-card text-foreground ring-1 ring-foreground/10",
                        message.mine ? "rounded-2xl rounded-br-md" : "rounded-2xl rounded-bl-md",
                        sameAuthor && "mt-0",
                      )}
                    >
                      {message.text !== null ? (
                        <p className="whitespace-pre-wrap break-words">{message.text}</p>
                      ) : (
                        <p className="text-sm italic opacity-80">
                          Bu mesaj bu cihazda çözülemedi (cihazın eklenmesinden önce gönderilmiş olabilir).
                        </p>
                      )}
                      <p
                        className={cn(
                          "mt-0.5 text-[0.65rem] tabular-nums",
                          message.mine ? "text-primary-foreground/70" : "text-muted-foreground",
                        )}
                      >
                        {clock(message.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={send}
        className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.5rem)] z-10 md:bottom-4"
      >
        <div className="flex items-end gap-1.5 rounded-xl bg-card p-1.5 ring-1 ring-foreground/10">
          <label htmlFor="dm-draft" className="sr-only">
            Mesaj
          </label>
          <textarea
            ref={draftRef}
            id="dm-draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            rows={1}
            maxLength={MAX_LENGTH}
            placeholder="Mesaj yaz…"
            className="max-h-32 min-h-11 w-full resize-none bg-transparent px-2.5 py-2.5 text-base outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={sending || draft.trim() === ""}
            aria-label={sending ? "Gönderiliyor" : "Gönder"}
            className="press grid size-11 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40"
          >
            <Send className="size-5" aria-hidden="true" />
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 px-1 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <p className="mt-1.5 px-1 text-[0.68rem] text-muted-foreground">
          Enter gönderir · Shift+Enter yeni satır · {draft.length}/{MAX_LENGTH}
        </p>
      </form>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Mesajı sil?"
        description="Mesaj karşı tarafta da görünmez olur. Bu işlem geri alınamaz."
        confirmLabel="Mesajı sil"
        pending={deleting}
        onConfirm={() => void removeMessage()}
      />

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Sohbeti sil?"
        description={`Bu sohbet listeden kaldırılır. ${peerName === "kullanıcı" ? "Karşı taraf" : `@${peerName}`} da silerse tüm mesajlar kalıcı olarak silinir.`}
        confirmLabel="Sohbeti sil"
        pending={deleting}
        onConfirm={() => void leaveConversation()}
      />
    </div>
  );
}
