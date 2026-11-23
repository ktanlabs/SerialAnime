"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Lock,
  MessageCircle,
  MoreVertical,
  Pencil,
  Reply,
  Send,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { IconButton } from "@/components/ui/IconButton";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/core/cn";

interface Detail {
  id: string;
  peer: { id: string; username: string | null };
  isRequest: boolean;
  peerPending: boolean;
}

interface Reaction {
  emoji: string;
  count: number;
  mine: boolean;
}

interface ReplyPreview {
  id: string;
  senderId: string;
  text: string | null;
}

interface ThreadMessage {
  id: string;
  seq: number;
  mine: boolean;
  /** null → kayıt çözülemedi (eski/bozuk kayıt); sohbet yine de açılır. */
  text: string | null;
  createdAt: string;
  editedAt: string | null;
  replyTo: ReplyPreview | null;
  reactions: Reaction[];
}

interface ServerMessage {
  id: string;
  seq: number;
  senderId: string;
  text: string | null;
  createdAt: string;
  editedAt: string | null;
  replyTo: ReplyPreview | null;
  reactions: Reaction[];
}

interface Receipts {
  peerLastDeliveredSeq: number;
  peerLastReadSeq: number;
}

const MAX_LENGTH = 2000;
/** `packages/shared/src/messaging.ts` ile aynı liste (istemci paketine sunucu kodu taşınmasın diye yerel). */
const REACTION_CHOICES = ["❤️", "😂", "👍", "😮", "😢", "🔥"];
/** Yazarken tek dokunuşla eklenen ifadeler: mobilde klavye değiştirmeye gerek yok. */
const QUICK_EMOJI = ["😀", "😂", "🥹", "❤️", "🔥", "👍", "🎉", "😮"];
const SEND_ERRORS: Record<string, string> = {
  banned: "Bu kullanıcı yasaklandığı için mesajlaşamazsın.",
  request_pending: "Karşı taraf isteğini kabul edene kadar en fazla 3 mesaj gönderebilirsin.",
  rate_limited: "Çok hızlı mesaj gönderiyorsun. Biraz bekle.",
  blocked: "Bu kullanıcıya mesaj gönderemezsin.",
  age_restricted:
    "Güvenlik nedeniyle 18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır.",
  muted: "Hesabın susturulduğu için mesaj gönderemezsin.",
  feature_disabled: "Mesajlaşma şu an geçici olarak kapalı.",
  invalid_text: "Mesaj boş olamaz ve 2000 karakteri geçemez.",
  invalid_reply: "Yanıtlanan mesaj artık bulunmuyor.",
  forbidden: "Yalnızca kendi mesajlarını düzenleyebilirsin.",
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

function toThreadMessage(row: ServerMessage, userId: string): ThreadMessage {
  return {
    id: row.id,
    seq: row.seq,
    mine: row.senderId === userId,
    text: row.text,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    replyTo: row.replyTo,
    reactions: row.reactions ?? [],
  };
}

function DeliveryTicks({ state }: { state: "sent" | "delivered" | "read" }) {
  if (state === "sent") {
    return <Check className="size-3" aria-label="Gönderildi" />;
  }
  return (
    <CheckCheck
      className={cn("size-3", state === "read" ? "opacity-100" : "opacity-55")}
      aria-label={state === "read" ? "Okundu" : "Teslim edildi"}
    />
  );
}

/**
 * Tek sohbet — sohbet uygulaması düzeni.
 *
 * Sabit yükseklikte tek ekran: başlık ve yazma alanı sabit, mesajlar kendi içinde
 * kayar. Böylece telefonda klavye açılınca yazma alanı yerinde kalır, yeni mesaj
 * geldiğinde sayfa zıplamaz.
 *
 * Faz 11 korunuyor: alıntılı yanıt, düzenleme, tepkiler, teslim/okundu tikleri.
 * Yeni: aşağı atla düğmesi, hızlı ifade şeridi, mesaj sayısı başlıkta.
 */
export function ConversationThread({
  conversationId,
  userId,
}: {
  conversationId: string;
  userId: string;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [receipts, setReceipts] = useState<Receipts>({
    peerLastDeliveredSeq: 0,
    peerLastReadSeq: 0,
  });
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<ThreadMessage | null>(null);
  const [editing, setEditing] = useState<ThreadMessage | null>(null);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ThreadMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const router = useRouter();
  const lastSeq = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);

  const pull = useCallback(async () => {
    for (let guard = 0; guard < 10; guard += 1) {
      // Son 20 mesaj yeniden çekilir: karşı tarafın düzenlemesi ve tepkileri de görünsün.
      const from = Math.max(0, lastSeq.current - 20);
      const response = await fetch(`/api/conversations/${conversationId}/messages?after=${from}`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const page = (await response.json()) as {
        messages: ServerMessage[];
        receipts?: Receipts;
      };
      const rows = page.messages ?? [];
      if (page.receipts) setReceipts(page.receipts);
      if (rows.length > 0) {
        lastSeq.current = Math.max(lastSeq.current, ...rows.map((row) => row.seq));
        setMessages((current) => {
          const merged = new Map(current.map((message) => [message.id, message]));
          for (const row of rows) merged.set(row.id, toThreadMessage(row, userId));
          return Array.from(merged.values()).sort((a, b) => a.seq - b.seq);
        });
      }
      if (lastSeq.current > 0) {
        void fetch(`/api/conversations/${conversationId}/delivered`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seq: lastSeq.current }),
        }).catch(() => undefined);
        if (document.visibilityState === "visible") {
          void fetch(`/api/conversations/${conversationId}/read`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ seq: lastSeq.current }),
          }).catch(() => undefined);
        }
      }
      if (rows.length < 100) return;
    }
  }, [conversationId, userId]);

  useEffect(() => {
    let alive = true;
    async function start() {
      try {
        const response = await fetch(`/api/conversations/${conversationId}`, { cache: "no-store" });
        if (!response.ok) {
          setFatal("Konuşma bulunamadı veya artık erişemiyorsun.");
          return;
        }
        const data = (await response.json()) as { conversation: Detail };
        if (!alive) return;
        setDetail(data.conversation);
        await pull();
      } catch {
        setFatal("Sohbet yüklenemedi. Bağlantını kontrol edip sayfayı yenile.");
      }
    }
    void start();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, 2500);
    const onVisible = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [conversationId, pull]);

  // Yeni mesajda yalnızca kullanıcı zaten en alttaysa otomatik kaydır: yukarıda
  // geçmişi okuyan kişi yerinden kopmaz.
  useEffect(() => {
    if (!atBottom) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, atBottom]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 96);
  }

  function jumpToLatest() {
    const el = scrollRef.current;
    setAtBottom(true);
    el?.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  function clearComposer() {
    setDraft("");
    setReplyTo(null);
    setEditing(null);
    setEmojiOpen(false);
  }

  function startReply(message: ThreadMessage) {
    setEditing(null);
    setReplyTo(message);
    draftRef.current?.focus();
  }

  function startEdit(message: ThreadMessage) {
    if (message.text === null) return;
    setReplyTo(null);
    setEditing(message);
    setDraft(message.text);
    draftRef.current?.focus();
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || sending || !detail) return;
    setSending(true);
    setError(null);
    try {
      if (editing) {
        const response = await fetch(
          `/api/conversations/${conversationId}/messages/${editing.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          },
        );
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          setError(SEND_ERRORS[data.error ?? ""] ?? "Mesaj düzenlenemedi. Tekrar dene.");
          return;
        }
        setMessages((current) =>
          current.map((message) =>
            message.id === editing.id
              ? { ...message, text, editedAt: new Date().toISOString() }
              : message,
          ),
        );
        clearComposer();
      } else {
        const response = await fetch(`/api/conversations/${conversationId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, replyToId: replyTo?.id }),
        });
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          setError(SEND_ERRORS[data.error ?? ""] ?? "Mesaj gönderilemedi. Tekrar dene.");
          return;
        }
        clearComposer();
        setAtBottom(true);
        await pull();
      }
      draftRef.current?.focus();
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSending(false);
    }
  }

  async function react(messageId: string, emoji: string) {
    setPickerFor(null);
    setError(null);
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages/${messageId}/reactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emoji }),
        },
      );
      if (!response.ok) {
        setError("Tepki kaydedilemedi. Tekrar dene.");
        return;
      }
      const data = (await response.json()) as { reactions: Reaction[] };
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId ? { ...message, reactions: data.reactions } : message,
        ),
      );
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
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
      const response = await fetch(
        `/api/conversations/${conversationId}/messages/${pendingDelete.id}`,
        {
          method: "DELETE",
        },
      );
      if (!response.ok) throw new Error();
      setMessages((current) => current.filter((message) => message.id !== pendingDelete.id));
      if (editing?.id === pendingDelete.id) clearComposer();
      if (replyTo?.id === pendingDelete.id) setReplyTo(null);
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
    const result: { key: string; label: string; items: ThreadMessage[] }[] = [];
    for (const message of messages) {
      const key = dayKey(message.createdAt);
      const last = result[result.length - 1];
      if (last && last.key === key) last.items.push(message);
      else result.push({ key, label: dayLabel(message.createdAt), items: [message] });
    }
    return result;
  }, [messages]);

  const peerName = detail?.peer.username ?? "kullanıcı";
  const composerTarget = editing ?? replyTo;

  return (
    <div className="relative flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h)-1.5rem)] flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/8 md:h-[calc(100dvh-var(--header-h)-3.5rem)]">
      <header className="z-20 flex shrink-0 items-center gap-1.5 border-b border-border/70 bg-card/95 px-1.5 py-2 backdrop-blur-md">
        <Link
          href="/mesajlar"
          aria-label="Mesajlara dön"
          className="press grid size-10 shrink-0 place-items-center rounded-full text-foreground hover:bg-muted"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>

        {detail ? (
          <Link
            href={`/u/${peerName}`}
            className="press flex min-w-0 flex-1 items-center gap-2.5 rounded-full p-1 pr-2 hover:bg-muted/60"
          >
            <span
              className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold uppercase text-primary"
              aria-hidden="true"
            >
              {peerName.slice(0, 1)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[0.95rem] font-semibold leading-tight">@{peerName}</span>
              <span className="flex items-center gap-1 text-[0.68rem] font-medium text-muted-foreground">
                <Lock className="size-2.5" aria-hidden="true" />
                gizli sohbet
                {messages.length > 0 ? <span className="tabular-nums">· {messages.length} mesaj</span> : null}
              </span>
            </span>
          </Link>
        ) : (
          <div className="flex flex-1 items-center gap-2.5 p-1">
            <Skeleton className="size-10 rounded-full" />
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
            className="size-10 rounded-full"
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
              <div
                className="fade-scale absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-xl bg-popover p-1 ring-1 ring-foreground/10"
                data-state="open"
              >
                <Link
                  href={`/u/${peerName}`}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted"
                >
                  Profili gör
                </Link>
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
        <p
          role="alert"
          className="m-3 rounded-xl bg-destructive/10 p-4 text-sm text-destructive ring-1 ring-destructive/30"
        >
          {fatal}
        </p>
      ) : null}

      {detail?.isRequest ? (
        <div className="m-3 flex shrink-0 flex-col gap-2.5 rounded-xl bg-primary/10 px-3.5 py-3 text-sm ring-1 ring-primary/25">
          <p>
            <strong className="font-semibold">@{peerName}</strong> sana mesaj isteği gönderdi. Kabul
            edersen konuşma açılır; reddedersen konuşma silinir.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void respond(true)}
              className="h-10 flex-1 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground sm:flex-none"
            >
              Kabul et
            </button>
            <button
              type="button"
              onClick={() => void respond(false)}
              className="h-10 flex-1 rounded-full bg-card px-4 text-sm font-medium ring-1 ring-foreground/10 sm:flex-none"
            >
              Reddet
            </button>
          </div>
        </div>
      ) : null}

      {/* Mesaj alanı: kendi içinde kayar; başlık ve yazma alanı sabit kalır. */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-label={`${peerName} ile sohbet`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
      >
        {detail && messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span
              className="grid size-16 place-items-center rounded-full bg-primary/12 text-primary"
              aria-hidden="true"
            >
              <MessageCircle className="size-7" />
            </span>
            <div>
              <p className="text-base font-semibold">Sohbet burada başlıyor</p>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">
                @{peerName} kişisine ilk mesajını yaz. Mesajların yalnızca ikinize görünür.
              </p>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label} className="flex flex-col gap-1.5">
              <p className="sticky top-0 z-[1] mx-auto w-fit rounded-full bg-muted/85 px-2.5 py-1 text-[0.66rem] font-semibold tracking-wide text-muted-foreground backdrop-blur-sm">
                {group.label}
              </p>
              <ul className="flex flex-col gap-1">
                {group.items.map((message, index) => {
                  const quotedName = message.replyTo?.senderId === userId ? "Sen" : `@${peerName}`;
                  const previous = group.items[index - 1];
                  const sameSenderRun = previous !== undefined && previous.mine === message.mine;
                  return (
                    <li
                      key={message.id}
                      className={cn(
                        "group/msg flex items-end gap-1.5",
                        message.mine ? "justify-end" : "justify-start",
                        sameSenderRun ? "mt-0" : index === 0 ? "mt-0" : "mt-2",
                      )}
                    >
                      {message.mine ? (
                        <MessageActions
                          message={message}
                          pickerOpen={pickerFor === message.id}
                          onTogglePicker={() =>
                            setPickerFor((current) => (current === message.id ? null : message.id))
                          }
                          onReply={() => startReply(message)}
                          onEdit={() => startEdit(message)}
                          onDelete={() => setPendingDelete(message)}
                          onReact={(emoji) => void react(message.id, emoji)}
                          align="end"
                        />
                      ) : null}

                      <div
                        className={cn(
                          "flex max-w-[86%] flex-col gap-1 sm:max-w-[72%]",
                          message.mine ? "items-end" : "items-start",
                        )}
                      >
                        <div
                          className={cn(
                            "px-3.5 py-2 text-[0.95rem] leading-relaxed shadow-sm",
                            message.mine
                              ? "rounded-[1.25rem] rounded-br-[0.4rem] bg-primary text-primary-foreground"
                              : "rounded-[1.25rem] rounded-bl-[0.4rem] bg-muted text-foreground",
                          )}
                        >
                          {message.replyTo ? (
                            <div
                              className={cn(
                                "mb-1.5 rounded-lg border-l-2 px-2 py-1 text-[0.72rem] leading-snug",
                                message.mine
                                  ? "border-primary-foreground/55 bg-primary-foreground/15"
                                  : "border-primary/55 bg-background/50",
                              )}
                            >
                              <p className="font-semibold">{quotedName}</p>
                              <p className="line-clamp-2 opacity-80">
                                {message.replyTo.text ?? "Bu mesaj görüntülenemiyor."}
                              </p>
                            </div>
                          ) : null}

                          {message.text !== null ? (
                            <p className="whitespace-pre-wrap break-words">{message.text}</p>
                          ) : (
                            <p className="text-sm italic opacity-80">Bu mesaj görüntülenemiyor.</p>
                          )}

                          <p
                            className={cn(
                              "mt-0.5 flex items-center justify-end gap-1 text-[0.64rem] tabular-nums",
                              message.mine ? "text-primary-foreground/75" : "text-muted-foreground",
                            )}
                          >
                            {message.editedAt ? <span>düzenlendi</span> : null}
                            <span>{clock(message.createdAt)}</span>
                            {message.mine ? (
                              <DeliveryTicks
                                state={
                                  message.seq <= receipts.peerLastReadSeq
                                    ? "read"
                                    : message.seq <= receipts.peerLastDeliveredSeq
                                      ? "delivered"
                                      : "sent"
                                }
                              />
                            ) : null}
                          </p>
                        </div>

                        {message.reactions.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {message.reactions.map((reaction) => (
                              <button
                                key={reaction.emoji}
                                type="button"
                                onClick={() => void react(message.id, reaction.emoji)}
                                aria-pressed={reaction.mine}
                                aria-label={`${reaction.emoji} tepkisi, ${reaction.count} kişi`}
                                className={cn(
                                  "flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.72rem] ring-1 transition-colors",
                                  reaction.mine
                                    ? "bg-primary/15 text-primary ring-primary/30"
                                    : "bg-muted/70 text-muted-foreground ring-foreground/8 hover:bg-muted",
                                )}
                              >
                                <span aria-hidden="true">{reaction.emoji}</span>
                                <span className="tabular-nums">{reaction.count}</span>
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      {message.mine ? null : (
                        <MessageActions
                          message={message}
                          pickerOpen={pickerFor === message.id}
                          onTogglePicker={() =>
                            setPickerFor((current) => (current === message.id ? null : message.id))
                          }
                          onReply={() => startReply(message)}
                          onEdit={() => startEdit(message)}
                          onDelete={() => setPendingDelete(message)}
                          onReact={(emoji) => void react(message.id, emoji)}
                          align="start"
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      {/* Aşağı atla: yukarıda geçmişi okuyan kullanıcı yeni mesajı kaçırmasın. */}
      {!atBottom && messages.length > 0 ? (
        <button
          type="button"
          onClick={jumpToLatest}
          aria-label="En son mesaja git"
          className="absolute bottom-24 right-4 z-20 grid size-10 place-items-center rounded-full bg-popover text-foreground shadow-lg ring-1 ring-foreground/10 hover:bg-muted"
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      <form
        onSubmit={submit}
        className="shrink-0 border-t border-border/70 bg-card/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md"
      >
        {composerTarget ? (
          <div className="mb-1.5 flex items-start gap-2 rounded-xl border-l-2 border-primary bg-muted/70 px-2.5 py-1.5 text-xs">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-primary">
                {editing ? "Mesajı düzenliyorsun" : "Yanıtlanıyor"}
              </p>
              <p className="truncate text-muted-foreground">
                {composerTarget.text ?? "Bu mesaj görüntülenemiyor."}
              </p>
            </div>
            <button
              type="button"
              onClick={clearComposer}
              aria-label={editing ? "Düzenlemeyi iptal et" : "Yanıtı iptal et"}
              className="press grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {emojiOpen ? (
          <div className="mb-1.5 flex flex-wrap gap-1 rounded-xl bg-muted/60 p-2">
            {QUICK_EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setDraft((current) => `${current}${emoji}`);
                  draftRef.current?.focus();
                }}
                aria-label={`${emoji} ekle`}
                className="press grid size-9 place-items-center rounded-lg text-lg hover:bg-background"
              >
                <span aria-hidden="true">{emoji}</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex items-end gap-1.5 rounded-[1.5rem] bg-muted/55 p-1.5 ring-1 ring-foreground/8 focus-within:ring-2 focus-within:ring-ring/60">
          <button
            type="button"
            onClick={() => setEmojiOpen((open) => !open)}
            aria-label="İfade ekle"
            aria-expanded={emojiOpen}
            className={cn(
              "press grid size-10 shrink-0 place-items-center rounded-full transition-colors",
              emojiOpen ? "bg-background text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <SmilePlus className="size-5" aria-hidden="true" />
          </button>
          <label htmlFor="dm-draft" className="sr-only">
            Mesaj
          </label>
          <textarea
            ref={draftRef}
            id="dm-draft"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && composerTarget) {
                event.preventDefault();
                clearComposer();
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit();
              }
            }}
            rows={1}
            maxLength={MAX_LENGTH}
            placeholder={editing ? "Mesajı düzenle…" : "Mesaj yaz…"}
            className="max-h-32 min-h-10 w-full resize-none bg-transparent px-1 py-2 text-base outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={sending || draft.trim() === ""}
            aria-label={editing ? "Düzenlemeyi kaydet" : sending ? "Gönderiliyor" : "Gönder"}
            className="press grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform disabled:scale-95 disabled:bg-muted disabled:text-muted-foreground"
          >
            {editing ? (
              <Check className="size-5" aria-hidden="true" />
            ) : (
              <Send className="size-[1.15rem]" aria-hidden="true" />
            )}
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-1.5 px-2 text-sm text-destructive">
            {error}
          </p>
        ) : (
          <p className="mt-1 px-2 text-[0.66rem] text-muted-foreground">
            {draft.length > 1700 ? `${draft.length}/${MAX_LENGTH} · ` : ""}Enter gönderir · Shift+Enter yeni satır
          </p>
        )}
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

/** Mesaj başına eylemler: tepki, yanıtla, (kendi mesajında) düzenle ve sil. */
function MessageActions({
  message,
  pickerOpen,
  onTogglePicker,
  onReply,
  onEdit,
  onDelete,
  onReact,
  align,
}: {
  message: ThreadMessage;
  pickerOpen: boolean;
  onTogglePicker: () => void;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReact: (emoji: string) => void;
  align: "start" | "end";
}) {
  const button =
    "press grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  return (
    <div
      className={cn(
        "relative mb-1 flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover/msg:opacity-100 md:group-focus-within/msg:opacity-100",
        align === "end" ? "order-first" : "order-last",
      )}
    >
      <button
        type="button"
        onClick={onTogglePicker}
        aria-label="Tepki bırak"
        aria-expanded={pickerOpen}
        className={button}
      >
        <SmilePlus className="size-3.5" aria-hidden="true" />
      </button>
      <button type="button" onClick={onReply} aria-label="Yanıtla" className={button}>
        <Reply className="size-3.5" aria-hidden="true" />
      </button>
      {message.mine ? (
        <>
          <button
            type="button"
            onClick={onEdit}
            disabled={message.text === null}
            aria-label="Mesajı düzenle"
            className={cn(button, "disabled:opacity-40")}
          >
            <Pencil className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label="Mesajı sil"
            className={cn(button, "hover:text-destructive")}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
          </button>
        </>
      ) : null}
      {pickerOpen ? (
        <div
          className={cn(
            "fade-scale absolute bottom-9 z-30 flex gap-0.5 rounded-full bg-popover p-1 ring-1 ring-foreground/10",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {REACTION_CHOICES.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact(emoji)}
              aria-label={`${emoji} tepkisi bırak`}
              className="grid size-8 place-items-center rounded-full text-base transition-colors hover:bg-muted"
            >
              <span aria-hidden="true">{emoji}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
