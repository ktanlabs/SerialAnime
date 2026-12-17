"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Copy,
  CornerUpLeft,
  Forward,
  Loader2,
  Lock,
  MessageCircle,
  MoreVertical,
  Palette,
  Pencil,
  Send,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/core/cn";

/** Duvarlak saat okuması; sohbet durumunu taze tutmak için olay işleyicilerinden çağrılır. */
function nowMs(): number {
  return Date.now();
}
import { useInteractionLock } from "@/components/system/AccountStatusProvider";

import type { AnimeCard } from "@/lib/catalog/anime-card";
import { LinkPreviewCard } from "@/components/share/LinkPreviewCard";

interface Detail {
  id: string;
  peer: { id: string; username: string | null; image: string | null; frozen?: boolean; deleted?: boolean };
  isRequest: boolean;
  peerPending: boolean;
  peerLastSeenAt: string | null;
  peerTyping: boolean;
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
  anime: AnimeCard | null;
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
  anime: AnimeCard | null;
  createdAt: string;
  editedAt: string | null;
  replyTo: ReplyPreview | null;
  reactions: Reaction[];
}

interface Receipts {
  peerLastDeliveredSeq: number;
  peerLastReadSeq: number;
  peerLastSeenAt: string | null;
  peerTyping: boolean;
}

interface InboxRow {
  id: string;
  peer: { id: string; username: string | null; image: string | null; frozen?: boolean; deleted?: boolean };
  lastAt: string;
  unread: number;
}

interface OpenMenu {
  message: ThreadMessage;
  /** Masaüstü menüsünün kırpılmış konumu (viewport koordinatı). */
  left: number;
  top: number;
}

const MAX_LENGTH = 2000;
/** `packages/shared/src/messaging.ts` ile aynı liste (istemci paketine sunucu kodu taşınmasın diye yerel). */
const REACTION_CHOICES = ["❤️", "😂", "👍", "😮", "😢", "🔥"];
/** Yazarken tek dokunuşla eklenen ifadeler: mobilde klavye değiştirmeye gerek yok. */
const QUICK_EMOJI = ["😀", "😂", "🥹", "❤️", "🔥", "👍", "🎉", "😮"];
const LONG_PRESS_MS = 420;
const SEND_ERRORS: Record<string, string> = {
  banned: "Bu kullanıcı yasaklandığı için mesajlaşamazsın.",
  request_pending: "Karşı taraf isteğini kabul edene kadar en fazla 3 mesaj gönderebilirsin.",
  rate_limited: "Çok hızlı mesaj gönderiyorsun. Biraz bekle.",
  blocked: "Bu kullanıcıya mesaj gönderemezsin.",
  age_restricted:
    "Güvenlik nedeniyle 18 yaşından küçük ve yetişkin hesaplar arasında mesajlaşma kapalıdır.",
  muted: "Sohbet banın olduğu için mesaj gönderemezsin.",
  frozen: "Bu hesap dondurulduğu için mesaj gönderemezsin.",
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
    anime: row.anime ?? null,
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
      className={cn("size-3", state === "read" ? "text-sky-200 opacity-100" : "opacity-55")}
      aria-label={state === "read" ? "Okundu" : "Teslim edildi"}
    />
  );
}

/**
 * Tek sohbet — sohbet uygulaması düzeni.
 *
 * Sabit yükseklikte tek ekran: başlık ve yazma alanı sabit, mesajlar kendi içinde
 * kayar. Böylece telefonda klavye açılınca yazma alanı yerinde kalır, yeni mesaj
 * geldiğinde sayfa zıplamaz. Yatay taşma yoktur: balonlar genişliğe göre küçülür,
 * uzun kelime ve bağlantılar kırılır.
 *
 * Mesaj balonuna uzun basmak (dokunmatik) veya sağ tıklamak eylem menüsünü açar:
 * tepki, yanıtla, kopyala, ilet, düzenle, sil. Mobilde alttan yükselen eylem
 * sayfası, masaüstünde imlecin yanında konumlanan menü olarak açılır.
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
    peerLastSeenAt: null,
    peerTyping: false,
  });
  const [draft, setDraft] = useState("");
  const lock = useInteractionLock();
  const [replyTo, setReplyTo] = useState<ThreadMessage | null>(null);
  const [editing, setEditing] = useState<ThreadMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ThreadMessage | null>(null);
  const [removing, setRemoving] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [forwarding, setForwarding] = useState<ThreadMessage | null>(null);
  const [forwardRows, setForwardRows] = useState<InboxRow[] | null>(null);
  const [forwardError, setForwardError] = useState<string | null>(null);
  const [forwardBusy, setForwardBusy] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [wallpaper, setWallpaper] = useState<{
    mode: "default" | "color" | "cover";
    color: string;
    coverUrl: string;
    brightness: number;
  }>(() => {
    if (typeof window === "undefined")
      return { mode: "default", color: "#111827", coverUrl: "", brightness: 0.55 };
    try {
      const raw = window.localStorage.getItem(`dm-wallpaper-${conversationId}`);
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return { mode: "default", color: "#111827", coverUrl: "", brightness: 0.55 };
  });
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [heartId, setHeartId] = useState<string | null>(null);
  const [swipe, setSwipe] = useState<{ id: string; dx: number } | null>(null);
  const [lastTap, setLastTap] = useState<{ id: string; time: number } | null>(null);
  const lastTypingRef = useRef(0);
  const router = useRouter();
  const toast = useToast();
  const lastSeq = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const pressTimer = useRef<number | null>(null);
  const pressOrigin = useRef<{ x: number; y: number } | null>(null);
  const longPressRef = useRef(false);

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
  // geçmişi okuyan kişi yerinden kopmaz. İlk yüklemede yerleşim tamamlanınca kaydırılır.
  useEffect(() => {
    if (!atBottom) return;
    const el = scrollRef.current;
    if (!el) return;
    const frame = window.requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages.length, atBottom, detail]);

  // iOS Safari klavyeyi görünür alanın üstüne bindirir. Klavye yüksekliği kadar alt boşluk
  // eklenir; yazma alanı klavyenin üstünde kalır, mesaj listesi kendi içinde daralır.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
        root.style.setProperty("--dm-keyboard-inset", `${Math.round(inset)}px`);
        if (inset > 100) {
          const el = scrollRef.current;
          if (el) el.scrollTop = el.scrollHeight;
        }
      });
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      root.style.removeProperty("--dm-keyboard-inset");
    };
  }, []);

  // Menü açıkken Esc ile kapanır; dokunmatikte kaydırma menüyü bırakmaz.
  useEffect(() => {
    if (!menu) {
      const reset = window.setTimeout(() => setSpotlightId(null), 0);
      return () => window.clearTimeout(reset);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenu(null);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  useEffect(() => {
    try {
      window.localStorage.setItem(`dm-wallpaper-${conversationId}`, JSON.stringify(wallpaper));
    } catch {
      /* ignore */
    }
  }, [wallpaper, conversationId]);

  useEffect(() => {
    if (!detail) return;
    const now = Date.now();
    if (draft.trim() && now - lastTypingRef.current > 1500) {
      lastTypingRef.current = now;
      void fetch(`/api/conversations/${conversationId}/typing`, { method: "POST" }).catch(() => undefined);
    }
  }, [draft, detail, conversationId]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 96);
    cancelPress();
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
    setMenu(null);
    setEditing(null);
    setReplyTo(message);
    draftRef.current?.focus();
  }

  function startEdit(message: ThreadMessage) {
    if (message.text === null) return;
    setMenu(null);
    setReplyTo(null);
    setEditing(message);
    setDraft(message.text);
    draftRef.current?.focus();
  }

  /* ---- Uzun basma ------------------------------------------------------- */

  function clearPressTimer() {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function cancelPress() {
    clearPressTimer();
    pressOrigin.current = null;
    setSwipe(null);
  }

  function onBubblePointerDown(event: ReactPointerEvent<HTMLDivElement>, message: ThreadMessage) {
    if (event.pointerType === "mouse") return;
    // Seçim tutamacı / bağlantı dokunuşu uzun basmayı başlatmasın.
    const target = event.target as HTMLElement;
    if (target.closest("a,button")) return;
    cancelPress();
    const { clientX, clientY } = event;
    pressOrigin.current = { x: clientX, y: clientY };
    longPressRef.current = false;
    setSwipe(null);
    // Parmak balondan çıksa bile kaydırma yarıda kalmasın (özellikle sağdaki kendi mesajları).
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* yakalama desteklenmiyorsa aşağıdaki mesafe eşiği yeterli */
    }
    pressTimer.current = window.setTimeout(() => {
      pressTimer.current = null;
      longPressRef.current = true;
      openMenu(message, clientX, clientY);
    }, LONG_PRESS_MS);
  }

  function onBubblePointerMove(event: ReactPointerEvent<HTMLDivElement>, message: ThreadMessage) {
    const origin = pressOrigin.current;
    if (!origin) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearPressTimer();
    // Yatay hareket baskınsa yanıt kaydırması; dikey hareket sayfayı kaydırır.
    if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setSwipe({ id: message.id, dx: Math.max(-84, Math.min(84, dx)) });
    } else if (swipe?.id === message.id && Math.abs(dy) > Math.abs(dx)) {
      setSwipe(null);
    }
  }

  function handleBubblePointerUp(event: ReactPointerEvent<HTMLDivElement>, message: ThreadMessage) {
    const origin = pressOrigin.current;
    const wasLongPress = longPressRef.current;
    longPressRef.current = false;
    if (wasLongPress) {
      cancelPress();
      return;
    }
    clearPressTimer();
    pressOrigin.current = null;
    setSwipe(null);
    if (!origin) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    // Sola/sağa kaydırma → yanıtlama. Kendi mesajları ve karşı taraf için aynı davranış.
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      startReply(message);
      return;
    }
    // Çift dokunuş → kalp.
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
      const now = nowMs();
      if (lastTap && lastTap.id === message.id && now - lastTap.time < 320) {
        setHeartId(message.id);
        window.setTimeout(() => setHeartId((current) => (current === message.id ? null : current)), 900);
        const hasHeart = message.reactions.some((reaction) => reaction.emoji === "❤️" && reaction.mine);
        if (!hasHeart) void react(message.id, "❤️");
        setLastTap(null);
      } else {
        setLastTap({ id: message.id, time: now });
      }
    }
  }

  function openMenu(message: ThreadMessage, x: number, y: number) {
    cancelPress();
    setSpotlightId(message.id);
    // Menü viewport dışına taşmasın: sağ/altta kalan boşluğa göre kırp.
    const left = Math.max(12, Math.min(x, window.innerWidth - 236));
    const top = Math.max(12, Math.min(y, window.innerHeight - 320));
    setMenu({ message, left, top });
  }

  /* ---- Eylemler --------------------------------------------------------- */

  async function copyMessage(message: ThreadMessage) {
    if (message.text === null) return;
    try {
      await navigator.clipboard.writeText(message.text);
    } catch {
      // Güvenli olmayan bağlamda (http) pano API'si yok: seçim tabanlı yedek.
      const area = document.createElement("textarea");
      area.value = message.text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      if (!ok) {
        toast.show({ title: "Kopyalanamadı", tone: "danger" });
        return;
      }
    }
    setMenu(null);
    toast.show({ title: "Mesaj kopyalandı", description: "Panoya alındı.", tone: "success" });
  }

  async function openForward(message: ThreadMessage) {
    if (message.text === null) return;
    setMenu(null);
    setForwarding(message);
    setForwardError(null);
    setForwardRows(null);
    try {
      const response = await fetch("/api/conversations", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as { conversations: InboxRow[] };
      setForwardRows(data.conversations ?? []);
    } catch {
      setForwardError("Sohbetler yüklenemedi. Tekrar dene.");
      setForwardRows([]);
    }
  }

  async function forwardTo(conversation: InboxRow) {
    if (!forwarding || forwarding.text === null) return;
    setForwardBusy(conversation.id);
    setForwardError(null);
    try {
      const response = await fetch(`/api/conversations/${conversation.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: forwarding.text }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setForwardError(SEND_ERRORS[data.error ?? ""] ?? "Mesaj iletilemedi. Tekrar dene.");
        return;
      }
      setForwarding(null);
      toast.show({
        title: "Mesaj iletildi",
        description: `@${conversation.peer.username ?? "kullanıcı"} kişisine gönderildi.`,
        tone: "success",
      });
      if (conversation.id === conversationId) await pull();
    } catch {
      setForwardError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setForwardBusy(null);
    }
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || sending || !detail || lock.locked) return;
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
        toast.show({ title: "Mesaj güncellendi", tone: "success" });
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
    setMenu(null);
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
    const target = pendingDelete;
    setDeleting(true);
    setMenu(null);
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages/${target.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error();
      // Hedef anında listeden düşmesin: kısa çıkış animasyonu tamamlansın.
      setRemoving((current) => [...current, target.id]);
      if (editing?.id === target.id) clearComposer();
      if (replyTo?.id === target.id) setReplyTo(null);
      setPendingDelete(null);
      window.setTimeout(() => {
        setMessages((current) => current.filter((message) => message.id !== target.id));
        setRemoving((current) => current.filter((id) => id !== target.id));
      }, 180);
      toast.show({ title: "Mesaj silindi", tone: "success" });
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

  const peerDeleted = Boolean(detail?.peer.deleted);
  const peerFrozen = Boolean(detail?.peer.frozen);
  const peerName = peerDeleted ? "Silinen Kullanıcı" : (detail?.peer.username ?? "kullanıcı");
  const composerTarget = editing ?? replyTo;
  const peerLastSeen = detail?.peerLastSeenAt ?? receipts.peerLastSeenAt;
  const peerIsTyping = detail?.peerTyping || receipts.peerTyping;
  const peerOnline =
    peerIsTyping || (!!peerLastSeen && nowMs() - new Date(peerLastSeen).getTime() < 90000);
  const peerStatusText = peerIsTyping
    ? "yazıyor…"
    : peerOnline
      ? "Çevrimiçi"
      : peerLastSeen
        ? `Son görülme ${new Date(peerLastSeen).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`
        : "Çevrimdışı";


  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-card lg:rounded-surface lg:border lg:shadow-surface">
      <header className="z-20 flex h-14 shrink-0 items-center gap-1 border-b border-border/70 bg-card px-1.5">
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
              className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/15 text-sm font-bold uppercase text-primary ring-1 ring-border"
              aria-hidden="true"
            >
              {detail.peer.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- 40 px avatar
                <img src={detail.peer.image} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                peerName.slice(0, 1)
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[0.95rem] font-bold leading-tight">@{peerName}</span>
              <span className="flex items-center gap-1 text-[0.7rem] font-medium text-muted-foreground">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    peerOnline ? "bg-emerald-400" : "bg-muted-foreground/40",
                  )}
                  aria-hidden="true"
                />
                {peerStatusText}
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

        <IconButton
          label="Sohbet görünümü"
          onClick={() => setWallpaperOpen(true)}
          className="size-10 rounded-full"
        >
          <Palette className="size-5" aria-hidden="true" />
        </IconButton>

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
              <div className="animate-menu-in absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-menu border bg-popover p-1 shadow-float">
                <Link
                  href={`/u/${peerName}`}
                  className="flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted"
                >
                  Profili gör
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmLeave(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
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
          className="m-3 rounded-surface bg-destructive/10 p-4 text-sm text-destructive ring-1 ring-destructive/30"
        >
          {fatal}
        </p>
      ) : null}

      {peerDeleted || peerFrozen ? (
        <div className="mx-3 mt-3 shrink-0 rounded-surface bg-muted/70 px-3.5 py-3 text-sm text-muted-foreground ring-1 ring-border">
          {peerDeleted
            ? "Bu hesap kapatıldı veya silindi. Geçmiş mesajlar korunur; yeni mesaj gönderilemez."
            : "Bu hesap donduruldu. Hesap sahibi yeniden etkinleştirene kadar mesaj gönderilemez."}
        </div>
      ) : null}

      {detail?.isRequest ? (
        <div className="mx-3 mt-3 flex shrink-0 flex-col gap-2.5 rounded-surface bg-primary/10 px-3.5 py-3 text-sm ring-1 ring-primary/25">
          <p>
            <strong className="font-semibold">@{peerName}</strong> sana mesaj isteği gönderdi. Kabul
            edersen konuşma açılır; reddedersen konuşma silinir.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void respond(true)}
              className="press h-10 flex-1 rounded-control bg-foreground px-4 text-sm font-semibold text-background sm:flex-none"
            >
              Kabul et
            </button>
            <button
              type="button"
              onClick={() => void respond(false)}
              className="press h-10 flex-1 rounded-control bg-card px-4 text-sm font-medium ring-1 ring-foreground/10 sm:flex-none"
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
        role="region"
        aria-label={`${peerName} ile sohbet`}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-secondary/20 px-2.5 py-3 sm:px-4"
        style={
          wallpaper.mode === "color"
            ? { backgroundColor: wallpaper.color }
            : wallpaper.mode === "cover" && wallpaper.coverUrl
              ? {
                  backgroundImage: `linear-gradient(rgba(0,0,0,${1 - wallpaper.brightness}), rgba(0,0,0,${1 - wallpaper.brightness})), url(${wallpaper.coverUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
        }
      >
        {detail && messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <span
              className="grid size-16 place-items-center rounded-full border border-primary/20 bg-primary/10 text-primary shadow-surface"
              aria-hidden="true"
            >
              <MessageCircle className="size-7" />
            </span>
            <div>
              <p className="text-base font-bold">Sohbet burada başlıyor</p>
              <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground text-balance">
                @{peerName} kişisine ilk mesajını yaz. Mesajların yalnızca ikinize görünür.
              </p>
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label} className="flex flex-col gap-1.5">
              <p className="sticky top-0 z-[1] mx-auto w-fit rounded-full bg-card/95 px-2.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground shadow-sm">
                {group.label}
              </p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((message, index) => {
                  const quotedName = message.replyTo?.senderId === userId ? "Sen" : `@${peerName}`;
                  const previous = group.items[index - 1];
                  const sameSenderRun = previous !== undefined && previous.mine === message.mine;
                  const state =
                    message.seq <= receipts.peerLastReadSeq
                      ? "read"
                      : message.seq <= receipts.peerLastDeliveredSeq
                        ? "delivered"
                        : "sent";
                  const isRemoving = removing.includes(message.id);

                  return (
                    <li
                      key={message.id}
                      className={cn(
                        "msg-row group/msg flex min-w-0 items-end gap-1",
                        message.mine ? "justify-end" : "justify-start",
                        sameSenderRun ? "mt-0" : index === 0 ? "mt-0" : "mt-3",
                        isRemoving && "msg-row-out",
                      )}
                    >

                      <div
                        className={cn(
                          "flex min-w-0 max-w-[85%] flex-col gap-1 sm:max-w-[72%]",
                          message.mine ? "items-end" : "items-start",
                        )}
                      >
                        <div
                          onPointerDown={(event) => onBubblePointerDown(event, message)}
                          onPointerMove={(event) => onBubblePointerMove(event, message)}
                          onPointerUp={(event) => handleBubblePointerUp(event, message)}
                          onPointerCancel={cancelPress}
                          onPointerLeave={(event) => {
                            if (event.pointerType === "mouse") cancelPress();
                          }}
                          onContextMenu={(event) => {
                            event.preventDefault();
                            openMenu(message, event.clientX, event.clientY);
                          }}
                          style={
                            swipe?.id === message.id
                              ? { transform: `translateX(${swipe.dx}px)` }
                              : undefined
                          }
                          className={cn(
                            "bubble relative max-w-full overflow-hidden px-3.5 py-2.5 text-[0.94rem] leading-relaxed shadow-sm [touch-action:pan-y]",
                            swipe?.id === message.id ? "will-change-transform" : "transition-[transform,box-shadow] duration-200",
                            message.mine
                              ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground"
                              : "rounded-2xl rounded-bl-md border border-border/70 bg-card text-foreground",
                            editing?.id === message.id &&
                              "ring-2 ring-primary/60 ring-offset-2 ring-offset-card",
                            spotlightId === message.id &&
                              "scale-[1.06] shadow-2xl ring-2 ring-primary/70 transition-transform",
                          )}
                        >
                          {swipe?.id === message.id && Math.abs(swipe.dx) > 24 ? (
                            <span
                              aria-hidden="true"
                              className={cn(
                                "pointer-events-none absolute top-1/2 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-full shadow-md",
                                swipe.dx > 0 ? "left-1.5" : "right-1.5",
                                message.mine
                                  ? "bg-primary-foreground text-primary"
                                  : "bg-primary text-primary-foreground",
                              )}
                            >
                              <CornerUpLeft className={cn("size-3.5", swipe.dx > 0 && "-scale-x-100")} />
                            </span>
                          ) : null}
                          {message.replyTo ? (
                            <div
                              className={cn(
                                "mb-1.5 rounded-control border-l-2 px-2 py-1 text-[0.72rem] leading-snug",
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
                            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                              {message.text}
                            </p>
                          ) : (
                            <p className="text-sm italic opacity-80">Bu mesaj görüntülenemiyor.</p>
                          )}

                          <p
                            className={cn(
                              "mt-0.5 flex items-center justify-end gap-1 text-[0.62rem] tabular-nums",
                              message.mine ? "text-primary-foreground/75" : "text-muted-foreground",
                            )}
                          >
                            {message.editedAt ? <span>düzenlendi</span> : null}
                            <span>{clock(message.createdAt)}</span>
                            {message.mine ? <DeliveryTicks state={state} /> : null}
                          </p>
                        </div>

                        {message.anime ? (
                          <Link
                            href={`/anime/${message.anime.slug}`}
                            className="mt-2 block overflow-hidden rounded-control border border-border/60 bg-background/40 transition-colors hover:bg-background/70"
                          >
                            <div className="flex gap-2.5 p-2">
                              {message.anime.coverUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element -- küçük kapak
                                <img
                                  src={message.anime.coverUrl}
                                  alt=""
                                  className="h-16 w-12 shrink-0 rounded object-cover"
                                  loading="lazy"
                                />
                              ) : null}
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">{message.anime.title}</p>
                                <p className="text-[0.7rem] text-muted-foreground">
                                  {message.anime.episodes ? `${message.anime.episodes} bölüm` : "Anime"}
                                  {message.anime.seasonYear ? ` · ${message.anime.seasonYear}` : ""}
                                </p>
                              </div>
                            </div>
                          </Link>
                        ) : null}
                        <LinkPreviewCard text={message.text ?? ""} className="max-w-full" />
                        {heartId === message.id ? (
                          <span className="pointer-events-none absolute inset-0 grid place-items-center text-3xl animate-ping">
                            ❤️
                          </span>
                        ) : null}
                      </div>

                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      {/*
        Ekran okuyucu yalnızca son mesajı duyurur. Kaydırma alanı canlı bölge olsaydı her
        yoklamada tüm sohbet yeniden okunurdu.
      */}
      <p className="sr-only" aria-live="polite">
        {messages.length > 0
          ? `${messages[messages.length - 1]?.mine ? "Sen" : peerName}: ${messages[messages.length - 1]?.text ?? ""}`
          : ""}
      </p>

      {/* Aşağı atla: yukarıda geçmişi okuyan kullanıcı yeni mesajı kaçırmasın. */}
      {!atBottom && messages.length > 0 ? (
        <button
          type="button"
          onClick={jumpToLatest}
          aria-label="En son mesaja git"
          className="press animate-pop-in absolute bottom-[5.5rem] right-3 z-20 grid size-10 place-items-center rounded-full bg-popover text-foreground shadow-lg ring-1 ring-foreground/10 hover:bg-muted"
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      <form
        onSubmit={submit}
        className="sticky bottom-0 z-30 shrink-0 border-t border-border/70 bg-card px-2 pt-2"
        style={{ paddingBottom: "calc(max(0.75rem, env(safe-area-inset-bottom, 0px)) + var(--dm-keyboard-inset, 0px))" }}
      >
        {composerTarget ? (
          <div className="animate-rise-in mb-1.5 flex items-start gap-2 rounded-surface border-l-2 border-primary bg-muted/70 px-2.5 py-1.5 text-xs">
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
          <div className="animate-rise-in mb-1.5 flex flex-wrap gap-1 rounded-surface bg-muted/60 p-2">
            {QUICK_EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setDraft((current) => `${current}${emoji}`);
                  draftRef.current?.focus();
                }}
                aria-label={`${emoji} ekle`}
                className="press grid size-9 place-items-center rounded-control text-lg hover:bg-background"
              >
                <span aria-hidden="true">{emoji}</span>
              </button>
            ))}
          </div>
        ) : null}

        {lock.locked ? (
          <p role="status" className="mb-1.5 rounded-control bg-muted/70 px-3 py-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Mesaj gönderme kilitli.</span>{" "}
            {lock.reason} Kısıt kalkınca tekrar yazabilirsin.
          </p>
        ) : null}
        <div
          className={cn(
            "flex items-end gap-1 rounded-[1.6rem] border border-border bg-background p-1 shadow-surface transition-shadow focus-within:border-border focus-within:ring-halo",
            lock.locked && "pointer-events-none opacity-50",
          )}
        >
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
            className="max-h-32 min-h-10 w-full min-w-0 resize-none bg-transparent px-1 py-2 text-base outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={sending || draft.trim() === ""}
            aria-label={editing ? "Düzenlemeyi kaydet" : sending ? "Gönderiliyor" : "Gönder"}
            className={cn(
              "press grid size-10 shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-150",
              "bg-primary text-primary-foreground disabled:bg-muted disabled:text-muted-foreground disabled:scale-95",
              "hover:scale-105 active:scale-95",
            )}
          >
            {sending ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : editing ? (
              <Check className="size-5" aria-hidden="true" />
            ) : (
              <Send className="size-[1.15rem]" aria-hidden="true" />
            )}
          </button>
        </div>

        {peerIsTyping ? (
          <div className="mb-1.5 flex items-center gap-2 px-2 text-xs text-muted-foreground">
            <span className="flex gap-1 rounded-full bg-muted px-2.5 py-1">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
            </span>
            <span>@{peerName} yazıyor…</span>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="animate-rise-in mt-1.5 px-2 text-sm text-destructive">
            {error}
          </p>
        ) : (
          <p className="mt-1 hidden px-2 text-[0.68rem] text-muted-foreground sm:block">
            {draft.length > 1600 ? `${draft.length}/${MAX_LENGTH} · ` : ""}
            Enter gönderir · Shift+Enter yeni satır · Uzun bas: seçenekler
          </p>
        )}
      </form>

      {/* Uzun basma menüsü — mobil eylem sayfası */}
      {menu ? (
        <div className="sm:hidden">
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => setMenu(null)}
            className="animate-fade-in fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mesaj seçenekleri"
            className="animate-sheet-in fixed inset-x-0 bottom-0 z-[61] rounded-t-3xl border border-border bg-popover p-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-18px_60px_-20px_rgba(0,0,0,0.8)]"
          >
            <span className="mx-auto mb-2 block h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            <div className="mx-1 mb-2 flex items-center gap-0.5 overflow-x-auto no-scrollbar">
              {REACTION_CHOICES.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void react(menu.message.id, emoji)}
                  aria-label={`${emoji} tepkisi bırak`}
                  className="press grid size-11 shrink-0 place-items-center rounded-full text-xl hover:bg-muted"
                >
                  <span aria-hidden="true">{emoji}</span>
                </button>
              ))}
            </div>
            <MenuActions
              message={menu.message}
              variant="sheet"
              onReply={() => startReply(menu.message)}
              onCopy={() => void copyMessage(menu.message)}
              onForward={() => void openForward(menu.message)}
              onEdit={() => startEdit(menu.message)}
              onDelete={() => {
                setMenu(null);
                setPendingDelete(menu.message);
              }}
            />
          </div>
        </div>
      ) : null}

      {/* Uzun basma menüsü — masaüstü açılır menüsü */}
      {menu ? (
        <div className="hidden sm:block">
          <button
            type="button"
            aria-label="Menüyü kapat"
            onClick={() => setMenu(null)}
            className="animate-fade-in fixed inset-0 z-[60] cursor-default"
          />
          <div
            role="menu"
            aria-label="Mesaj seçenekleri"
            style={{ left: menu.left, top: menu.top } as CSSProperties}
            className="animate-menu-in fixed z-[61] w-56 overflow-hidden rounded-surface border border-border bg-popover p-1 shadow-2xl"
          >
            <div className="mb-1 flex items-center gap-0.5 border-b border-border/70 pb-1">
              {REACTION_CHOICES.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  role="menuitem"
                  onClick={() => void react(menu.message.id, emoji)}
                  aria-label={`${emoji} tepkisi bırak`}
                  className="press grid size-8 flex-1 place-items-center rounded-control text-base hover:bg-muted"
                >
                  <span aria-hidden="true">{emoji}</span>
                </button>
              ))}
            </div>
            <MenuActions
              message={menu.message}
              variant="menu"
              onReply={() => startReply(menu.message)}
              onCopy={() => void copyMessage(menu.message)}
              onForward={() => void openForward(menu.message)}
              onEdit={() => startEdit(menu.message)}
              onDelete={() => {
                setMenu(null);
                setPendingDelete(menu.message);
              }}
            />
          </div>
        </div>
      ) : null}

      <Sheet
        open={forwarding !== null}
        onOpenChange={(open) => {
          if (!open) setForwarding(null);
        }}
        title="Mesajı ilet"
        hideTitle
        contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-[var(--radius-sheet)] border border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-surface sm:pb-4"
      >
        <p className="text-base font-semibold">Mesajı ilet</p>
        <p className="mt-0.5 line-clamp-2 rounded-control bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
          {forwarding?.text ?? "Bu mesaj görüntülenemiyor."}
        </p>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
          {forwardRows === null ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-12 rounded-surface" />
              ))}
            </div>
          ) : forwardRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              İletilecek sohbet yok. Önce birine mesaj yaz.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {forwardRows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    disabled={forwardBusy !== null}
                    onClick={() => void forwardTo(row)}
                    className="press flex w-full items-center gap-2.5 rounded-surface px-2 py-2 text-left hover:bg-muted disabled:opacity-60"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold uppercase text-primary">
                      {(row.peer.username ?? "?").slice(0, 1)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      @{row.peer.username ?? "kullanıcı"}
                    </span>
                    {forwardBusy === row.id ? (
                      <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />
                    ) : (
                      <Forward className="size-4 text-muted-foreground" aria-hidden="true" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {forwardError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {forwardError}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => setForwarding(null)}
          className="press mt-3 h-11 w-full rounded-full bg-muted text-sm font-semibold text-foreground hover:bg-muted/80"
        >
          Vazgeç
        </button>
      </Sheet>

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

      <Sheet
        open={wallpaperOpen}
        onOpenChange={setWallpaperOpen}
        title="Sohbet görünümü"
        hideTitle
        contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-[var(--radius-sheet)] border border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[24rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-surface sm:pb-4"
      >
        <p className="text-base font-semibold">Sohbet görünümü</p>
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex gap-2">
            {([
              ["default", "Varsayılan"],
              ["color", "Renk"],
              ["cover", "Kapak"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setWallpaper((w) => ({ ...w, mode: value }))}
                className={cn(
                  "press flex-1 rounded-full px-3 py-2 text-sm font-medium ring-1",
                  wallpaper.mode === value
                    ? "bg-primary text-primary-foreground ring-primary"
                    : "bg-muted/60 text-foreground ring-border hover:bg-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {wallpaper.mode === "color" ? (
            <div className="flex flex-wrap gap-2">
              {["#0b0b0f", "#111827", "#1e293b", "#0f172a", "#1f2937", "#3f1d2e", "#1a2e1a", "#2e2a1a"].map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  onClick={() => setWallpaper((w) => ({ ...w, color }))}
                  className={cn(
                    "size-9 rounded-full ring-2 ring-offset-2 ring-offset-card",
                    wallpaper.color === color ? "ring-primary" : "ring-transparent",
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input
                type="color"
                value={wallpaper.color}
                onChange={(event) => setWallpaper((w) => ({ ...w, color: event.target.value }))}
                className="size-9 cursor-pointer rounded-full border border-border bg-transparent"
                aria-label="Özel renk"
              />
            </div>
          ) : null}
          {wallpaper.mode === "cover" ? (
            <div className="flex flex-col gap-2">
              <input
                type="url"
                value={wallpaper.coverUrl}
                onChange={(event) => setWallpaper((w) => ({ ...w, coverUrl: event.target.value }))}
                placeholder="Kapak görsel URL'si"
                className="h-10 w-full rounded-control border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
              />
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                Parlaklık
                <input
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={wallpaper.brightness}
                  onChange={(event) =>
                    setWallpaper((w) => ({ ...w, brightness: Number(event.target.value) }))
                  }
                  className="flex-1"
                />
              </label>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setWallpaperOpen(false)}
          className="press mt-4 h-11 w-full rounded-full bg-muted text-sm font-semibold text-foreground hover:bg-muted/80"
        >
          Tamam
        </button>
      </Sheet>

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

/**
 * Balonun yanındaki küçük araçlar: dokunmatikte uzun basmayı bilmeyenler ve
 * klavye kullanıcıları için görünür bir kapı. Masaüstünde yalnızca hover/odakta
 * belirir; dokunmatikte soluk durur, dokunma hedefi 36 px'in altına inmez.
 */
function MessageTools({
  align,
  onOpen,
  onReply,
}: {
  align: "start" | "end";
  onOpen: (x: number, y: number) => void;
  onReply: () => void;
}) {
  const button =
    "press grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";
  return (
    <div
      className={cn(
        "mb-1 flex shrink-0 items-center gap-0.5 opacity-50 transition-opacity md:opacity-0 md:group-hover/msg:opacity-100 md:group-focus-within/msg:opacity-100",
        align === "end" ? "order-first" : "order-last",
      )}
    >
      <button type="button" onClick={onReply} aria-label="Yanıtla" className={button}>
        <CornerUpLeft className="size-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          onOpen(rect.left, rect.top);
        }}
        aria-label="Mesaj seçenekleri"
        aria-haspopup="menu"
        className={button}
      >
        <MoreVertical className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Menü/eylem sayfası satırları: tek kaynak, iki sunum. */
function MenuActions({
  message,
  variant,
  onReply,
  onCopy,
  onForward,
  onEdit,
  onDelete,
}: {
  message: ThreadMessage;
  variant: "sheet" | "menu";
  onReply: () => void;
  onCopy: () => void;
  onForward: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const base =
    variant === "sheet"
      ? "flex w-full items-center gap-3 rounded-surface px-3 py-2.5 text-left text-[0.95rem] font-medium hover:bg-muted"
      : "flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-[0.85rem] font-medium hover:bg-muted";
  const iconClass = variant === "sheet" ? "size-[1.15rem]" : "size-4";
  const actions = [
    { key: "reply", label: "Yanıtla", icon: CornerUpLeft, onClick: onReply },
    { key: "copy", label: "Kopyala", icon: Copy, onClick: onCopy },
    { key: "forward", label: "İlet", icon: Forward, onClick: onForward },
    ...(message.mine && message.text !== null
      ? [{ key: "edit", label: "Düzenle", icon: Pencil, onClick: onEdit }]
      : []),
  ];
  return (
    <div role="group">
      {actions.map(({ key, label, icon: Icon, onClick }) => (
        <button key={key} type="button" role={variant === "menu" ? "menuitem" : undefined} onClick={onClick} className={base}>
          <Icon className={cn(iconClass, "text-muted-foreground")} aria-hidden="true" />
          {label}
        </button>
      ))}
      {message.mine ? (
        <button
          type="button"
          role={variant === "menu" ? "menuitem" : undefined}
          onClick={onDelete}
          className={cn(base, "text-destructive hover:bg-destructive/10")}
        >
          <Trash2 className={iconClass} aria-hidden="true" />
          Sil
        </button>
      ) : null}
    </div>
  );
}
