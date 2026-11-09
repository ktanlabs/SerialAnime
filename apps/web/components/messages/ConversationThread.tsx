"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  computeSafetyNumber,
  decryptMessages,
  ensureDevice,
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

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleString("tr-TR", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
}

export function ConversationThread({ conversationId, userId }: { conversationId: string; userId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [messages, setMessages] = useState<DecryptedMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [safety, setSafety] = useState<string | null>(null);
  const lastSeq = useRef(0);
  const deviceRef = useRef<Awaited<ReturnType<typeof ensureDevice>> | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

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
          setFatal("Konuşma bulunamadı.");
          return;
        }
        const data = (await response.json()) as { conversation: Detail };
        if (!alive) return;
        setDetail(data.conversation);
        deviceRef.current = await ensureDevice(userId);
        await pull();
        computeSafetyNumber(userId, data.conversation.peer.id).then((code) => alive && setSafety(code)).catch(() => undefined);
      } catch (cause) {
        setFatal((cause as Error).message === "too_many_devices" ? "Çok fazla cihazın var. Ayarlar'dan eskilerini kaldır." : "Şifreleme hazırlanamadı. Sayfayı yenile.");
      }
    }
    void start();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [conversationId, userId, pull]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending || !detail) return;
    setSending(true);
    setError(null);
    try {
      await sendEncrypted({ conversationId, myUserId: userId, peerUserId: detail.peer.id, text });
      setDraft("");
      await pull();
    } catch (cause) {
      setError(SEND_ERRORS[(cause as Error).message] ?? "Mesaj gönderilemedi. Tekrar dene.");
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
    else window.location.assign("/mesajlar");
  }

  if (fatal) {
    return (
      <p role="alert" className="rounded-card border border-line bg-surface p-4 text-sm text-danger">
        {fatal}
      </p>
    );
  }
  if (!detail) return <p className="text-sm text-muted">Yükleniyor…</p>;

  return (
    <div className="flex min-h-[70dvh] flex-col gap-3">
      <header className="flex items-center gap-3">
        <Link href="/mesajlar" className="text-sm font-semibold text-accent">
          ← Mesajlar
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold">@{detail.peer.username ?? "kullanıcı"}</h1>
      </header>

      <details className="rounded-card border border-line bg-surface p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Uçtan uca şifreli · güvenlik kodu</summary>
        <p className="mt-2 text-muted">
          Bu sohbetin içeriğini yalnızca sen ve karşı taraf okuyabilir. Karşındakinin gerçekten o kişi olduğundan emin olmak için bu kodu onunla başka bir
          kanaldan (yüz yüze, telefon) karşılaştır; aynıysa araya kimse girmemiştir. Kod değişirse yeni bir cihaz eklenmiş olabilir.
        </p>
        <p className="mt-2 font-mono text-base tracking-wider">{safety ?? "hesaplanıyor…"}</p>
        <p className="mt-2 text-xs text-muted">Sınır: ileri gizlilik yoktur; yeni bir cihaz, eklenmeden önceki mesajları okuyamaz.</p>
      </details>

      {detail.isRequest ? (
        <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-3 text-sm">
          <p>
            <strong>@{detail.peer.username}</strong> sana mesaj isteği gönderdi. Kabul edersen konuşma açılır; reddedersen konuşma silinir.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => void respond(true)} className="h-11 rounded-full bg-accent px-5 font-semibold text-accent-fg">
              Kabul et
            </button>
            <button type="button" onClick={() => void respond(false)} className="h-11 rounded-full bg-surface-2 px-5 font-semibold">
              Reddet
            </button>
          </div>
        </div>
      ) : null}

      <ul className="flex flex-1 flex-col gap-2" aria-live="polite">
        {messages.map((message) => (
          <li key={message.id} className={`flex ${message.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${message.mine ? "bg-accent text-accent-fg" : "bg-surface-2"}`}>
              {message.text !== null ? (
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
              ) : (
                <p className="text-sm italic opacity-80">Bu mesaj bu cihazda çözülemedi (cihazın eklenmesinden önce gönderilmiş olabilir).</p>
              )}
              <p className="mt-1 text-[11px] opacity-70">{timeLabel(message.createdAt)}</p>
            </div>
          </li>
        ))}
        <div ref={bottomRef} />
      </ul>

      <form onSubmit={send} className="flex flex-col gap-2">
        <label htmlFor="dm-draft" className="sr-only">
          Mesaj
        </label>
        <textarea
          id="dm-draft"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={2}
          maxLength={MAX_LENGTH}
          placeholder="Mesaj yaz…"
          className="w-full resize-none rounded-xl border border-line bg-surface-2 p-3 text-base outline-none focus:border-accent"
        />
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={sending || draft.trim() === ""} className="h-12 rounded-full bg-accent font-semibold text-accent-fg disabled:opacity-50">
          {sending ? "Gönderiliyor…" : "Gönder"}
        </button>
      </form>
    </div>
  );
}
