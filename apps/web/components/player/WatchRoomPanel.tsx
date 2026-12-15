"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Link2,
  Loader2,
  LogOut,
  MessageCircle,
  Radio,
  Send,
  Share2,
  Users,
  X,
} from "lucide-react";
import { roomErrorText, type WatchRoom } from "@/lib/player/room-client";

interface WatchRoomPanelProps {
  open: boolean;
  onClose: () => void;
  room: WatchRoom;
  animeId: number;
  episodeNumber: number;
  title: string;
  signedIn: boolean;
  /** Paylaşım bağlantısında kullanılacak yol (ör. /anime/slug/bolum/1). */
  sharePath: string;
}

/** Oda sahibinin ayar formu. Açıldığı andaki değerlerle tohumlanır. */
function RoomSettingsForm({
  room,
  onError,
}: {
  room: WatchRoom;
  onError: (message: string | null) => void;
}) {
  const current = room.room;
  const [visibility, setVisibility] = useState<"public" | "link" | "private">(current?.visibility ?? "link");
  const [maxMembers, setMaxMembers] = useState(current?.maxMembers ?? 12);
  const [chatEnabled, setChatEnabled] = useState(current?.chatEnabled ?? true);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  if (!current) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    onError(null);
    const result = await room.updateSettings({
      visibility,
      maxMembers,
      chatEnabled,
      ...(password.trim() ? { password: password.trim() } : {}),
    });
    setBusy(false);
    if (!result.ok) onError(roomErrorText(result.error));
    else setPassword("");
  }

  return (
    <form onSubmit={submit} className="mt-2.5 space-y-2.5">
      <label className="block">
        <span className="mb-1 block text-[0.68rem] font-semibold text-white/55">Kimler girebilir</span>
        <select
          value={visibility}
          onChange={(event) => setVisibility(event.target.value as typeof visibility)}
          className="h-9 w-full rounded-control border border-white/15 bg-black/60 px-2 text-sm text-white"
        >
          <option value="public">Herkese açık (toplulukta listelenir)</option>
          <option value="link">Bağlantıyla giren</option>
          <option value="private">Yalnızca şifreyle</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-[0.68rem] font-semibold text-white/55">Kişi sayısı</span>
          <input
            type="number"
            min={2}
            max={50}
            value={maxMembers}
            onChange={(event) => setMaxMembers(Number(event.target.value))}
            className="h-9 w-full rounded-control border border-white/15 bg-black/60 px-2 text-sm text-white"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[0.68rem] font-semibold text-white/55">Yeni şifre</span>
          <input
            type="text"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={current.hasPassword ? "Değiştir" : "İsteğe bağlı"}
            autoComplete="off"
            className="h-9 w-full rounded-control border border-white/15 bg-black/60 px-2 text-sm text-white placeholder:text-white/35"
          />
        </label>
      </div>
      <label className="flex items-center justify-between gap-2">
        <span className="font-semibold text-white/80">Sohbet açık</span>
        <input
          type="checkbox"
          checked={chatEnabled}
          onChange={(event) => setChatEnabled(event.target.checked)}
          className="size-4 accent-[var(--primary)]"
        />
      </label>
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 font-semibold text-primary-foreground disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
          Kaydet
        </button>
        <button
          type="button"
          onClick={() => void room.closeRoom()}
          className="rounded-full px-3 py-1.5 font-semibold text-destructive hover:bg-destructive/15"
        >
          Odayı kapat
        </button>
      </div>
    </form>
  );
}

/** Odada sohbet alanı. Oda sahibi ve konuk aynı bileşeni kullanır. */
export function RoomChat({ room, disabled }: { room: WatchRoom; disabled: boolean }) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const myId = room.state ? undefined : undefined;

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [room.messages.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    setText("");
    await room.sendMessage(value);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={listRef} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-[0.8rem] leading-snug">
        {room.messages.length === 0 ? (
          <p className="py-4 text-center text-xs text-white/45">Henüz mesaj yok. İlk mesajı sen yaz.</p>
        ) : (
          room.messages.slice(-40).map((message) => (
            <p key={message.id} className="text-white/90">
              <span className="font-bold text-primary">{message.name}</span>{" "}
              <span className={message.userId === myId ? "text-white/60" : ""}>{message.body}</span>
            </p>
          ))
        )}
      </div>
      <form onSubmit={submit} className="mt-2 flex items-center gap-1.5">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={disabled ? "Sohbet bu odada kapalı" : "Mesaj yaz…"}
          maxLength={240}
          disabled={disabled}
          aria-label="Oda sohbeti"
          className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-primary/70 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || text.trim().length === 0}
          aria-label="Gönder"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Send className="size-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}

/**
 * "Oda ile izle" paneli.
 *
 * Sekmeler: oda kur · koda katıl · (odadaysa) oda bilgisi ve sohbet. Oda sahibi ayarları
 * buradan değiştirir, bağlantıyı kopyalar, toplulukta ya da mesajda paylaşır.
 */
export function WatchRoomPanel({
  open,
  onClose,
  room,
  animeId,
  episodeNumber,
  title,
  signedIn,
  sharePath,
}: WatchRoomPanelProps) {
  const [tab, setTab] = useState<"create" | "join">("create");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Oda kurma alanları
  const [visibility, setVisibility] = useState<"public" | "link" | "private">("link");
  const [password, setPassword] = useState("");
  const [maxMembers, setMaxMembers] = useState(12);
  const [chatEnabled, setChatEnabled] = useState(true);
  // Katılma alanları
  const [joinCode, setJoinCode] = useState("");
  const [joinPassword, setJoinPassword] = useState("");

  if (!open) return null;

  const shareUrl =
    room.code && typeof window !== "undefined"
      ? `${window.location.origin}${sharePath}?oda=${room.code}`
      : "";
  const shareText = room.code
    ? `${title} · ${episodeNumber}. bölümü birlikte izliyoruz. Katıl: ${shareUrl} (oda kodu: ${room.code})`
    : "";

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await room.create({
      animeId,
      episodeNumber,
      visibility,
      password: password.trim() || undefined,
      maxMembers,
      chatEnabled,
    });
    setBusy(false);
    if (!result.ok) setError(roomErrorText(result.error));
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    // Önce şifresiz dene; şifre gerekiyorsa şifreyle tekrar istenir.
    let result = await room.join(joinCode);
    if (!result.ok && result.error === "password_required") {
      if (!joinPassword.trim()) {
        setBusy(false);
        setError("Bu oda şifreli. Şifreyi gir.");
        return;
      }
      result = await room.join(joinCode, joinPassword);
    }
    setBusy(false);
    if (!result.ok) setError(roomErrorText(result.error));
  }

  return (
    <>
      <button
        type="button"
        aria-label="Paneli kapat"
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-label="İzleme odası"
        className="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-surface border border-white/15 bg-black/90 text-white shadow-[0_18px_60px_rgba(0,0,0,.65)] backdrop-blur-md"
        onPointerDown={(event) => event.stopPropagation()}
      >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Users className="size-4 text-primary" aria-hidden="true" />
          Oda ile izle
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Paneli kapat"
          className="grid size-8 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {!signedIn ? (
        <div className="space-y-3 p-4 text-sm">
          <p className="text-white/75">Odaya katılmak ve sohbet etmek için giriş yapmalısın.</p>
          <Link
            href={`/giris?donus=${encodeURIComponent(sharePath)}`}
            className="inline-flex h-10 items-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Giriş yap
          </Link>
        </div>
      ) : room.code && room.room ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/50">Oda kodu</p>
              <p className="font-mono text-2xl font-extrabold tracking-[0.2em] text-white">{room.code}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={copyLink}
                className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold transition-colors hover:bg-white/20"
              >
                {copied ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}
                {copied ? "Kopyalandı" : "Bağlantı"}
              </button>
              <button
                type="button"
                onClick={() => void room.leave()}
                aria-label="Odadan ayrıl"
                title="Odadan ayrıl"
                className="press grid size-9 place-items-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-destructive/25 hover:text-white"
              >
                <LogOut className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[0.72rem]">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold">
              <Users className="size-3.5" aria-hidden="true" />
              {room.state?.members.length ?? 1}/{room.room.maxMembers}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold">
              <Radio className="size-3.5 text-primary" aria-hidden="true" />
              {room.state?.self.isHost ? "Oynatmayı sen yönetiyorsun" : "Oda sahibini takip ediyorsun"}
            </span>
            {room.room.visibility === "public" ? (
              <span className="rounded-full bg-primary/20 px-2.5 py-1 font-semibold text-primary">Herkese açık</span>
            ) : null}
            {room.room.hasPassword ? (
              <span className="rounded-full bg-white/10 px-2.5 py-1 font-semibold">Şifreli</span>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Link
              href={`/topluluk?paylas=${encodeURIComponent(shareText)}`}
              className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold transition-colors hover:bg-white/20"
            >
              <Share2 className="size-3.5" aria-hidden="true" />
              Toplulukta paylaş
            </Link>
            <Link
              href="/mesajlar/yeni"
              onClick={() => {
                // Davet metni panoya kopyalanır: sohbeti seçince yapıştırmak yeterli.
                void navigator.clipboard?.writeText(shareText).catch(() => undefined);
              }}
              className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold transition-colors hover:bg-white/20"
            >
              <MessageCircle className="size-3.5" aria-hidden="true" />
              Mesajla paylaş
            </Link>
          </div>

          <div className="min-h-0 flex-1 space-y-2">
            <RoomChat room={room} disabled={!room.room.chatEnabled} />
          </div>

          {room.state?.self.isHost ? (
            <details className="rounded-surface border border-white/10 bg-white/5 p-2.5 text-xs">
              <summary className="cursor-pointer select-none font-semibold text-white/80">Oda ayarları</summary>
              <RoomSettingsForm room={room} onError={setError} />
            </details>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3 p-3.5">
          <div className="flex rounded-full bg-white/10 p-1 text-xs font-semibold" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "create"}
              onClick={() => {
                setTab("create");
                setError(null);
              }}
              className={`flex-1 rounded-full py-1.5 transition-colors ${tab === "create" ? "bg-white text-black" : "text-white/70 hover:text-white"}`}
            >
              Oda kur
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "join"}
              onClick={() => {
                setTab("join");
                setError(null);
              }}
              className={`flex-1 rounded-full py-1.5 transition-colors ${tab === "join" ? "bg-white text-black" : "text-white/70 hover:text-white"}`}
            >
              Koda katıl
            </button>
          </div>

          {error ? (
            <p role="alert" className="rounded-control bg-destructive/15 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          {tab === "create" ? (
            <form onSubmit={handleCreate} className="space-y-2.5 text-sm">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/60">Kimler girebilir</span>
                <select
                  value={visibility}
                  onChange={(event) => setVisibility(event.target.value as typeof visibility)}
                  className="h-10 w-full rounded-control border border-white/15 bg-black/60 px-2.5 text-sm text-white"
                >
                  <option value="public">Herkese açık (toplulukta listelenir)</option>
                  <option value="link">Bağlantısı olan</option>
                  <option value="private">Yalnızca şifreyle</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/60">Şifre (isteğe bağlı)</span>
                  <input
                    type="text"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={visibility === "private" ? "En az 4 karakter" : "Yok"}
                    maxLength={64}
                    autoComplete="off"
                    className="h-10 w-full rounded-control border border-white/15 bg-black/60 px-2.5 text-sm text-white placeholder:text-white/35"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-white/60">Kişi sayısı</span>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={maxMembers}
                    onChange={(event) => setMaxMembers(Number(event.target.value))}
                    className="h-10 w-full rounded-control border border-white/15 bg-black/60 px-2.5 text-sm text-white"
                  />
                </label>
              </div>
              <label className="flex items-center justify-between gap-2 rounded-control bg-white/5 px-3 py-2">
                <span className="text-xs font-semibold text-white/80">Sohbet açık</span>
                <input
                  type="checkbox"
                  checked={chatEnabled}
                  onChange={(event) => setChatEnabled(event.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                Oda oluştur
              </button>
            </form>
          ) : (
            <form onSubmit={handleJoin} className="space-y-2.5 text-sm">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/60">Oda kodu</span>
                <input
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  placeholder="ABC123"
                  maxLength={10}
                  autoComplete="off"
                  autoCapitalize="characters"
                  className="h-11 w-full rounded-control border border-white/15 bg-black/60 px-3 text-center font-mono text-lg font-bold tracking-[0.25em] text-white placeholder:text-white/25"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-white/60">Şifre (gerekiyorsa)</span>
                <input
                  type="text"
                  value={joinPassword}
                  onChange={(event) => setJoinPassword(event.target.value)}
                  placeholder="Şifresiz odada boş bırak"
                  autoComplete="off"
                  className="h-10 w-full rounded-control border border-white/15 bg-black/60 px-2.5 text-sm text-white placeholder:text-white/35"
                />
              </label>
              <button
                type="submit"
                disabled={busy || joinCode.trim().length < 4}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                Katıl
              </button>
            </form>
          )}
        </div>
      )}
    </div>
    </>
  );
}

/**
 * Tam ekranda / oynatma sırasında ekrana düşen sohbet balonları.
 *
 * Yalnızca son 8 saniyedeki mesajlar görünür; en fazla 4 balon üst üste biner, sağ üstte
 * durur ve yazıyı kapatmaz. "Kapat" düğmesi balonları gizler. Yeni mesaj gelince tekrar
 * görünür (kullanıcı istemedikçe ekranı kaplamaz: balonlar başsız/şeffaf zeminde küçüktür).
 */
export function RoomBubbles({ room }: { room: WatchRoom }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1500);
    return () => window.clearInterval(timer);
  }, []);

  if (!room.code || !room.room?.chatEnabled || !room.bubblesVisible) return null;
  const recent = room.messages
    .filter((message) => now - new Date(message.createdAt).getTime() < 8000)
    .slice(-4);
  if (recent.length === 0) return null;

  return (
    <div className="pointer-events-none absolute right-2.5 top-3 z-40 flex max-w-[min(17rem,62%)] flex-col items-end gap-1.5 sm:right-4 sm:top-4">
      <button
        type="button"
        onClick={() => room.setBubblesVisible(false)}
        className="pointer-events-auto mb-0.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[0.65rem] font-semibold text-white/85 backdrop-blur transition-colors hover:bg-black/75"
      >
        <X className="size-3" aria-hidden="true" />
        Sohbet balonlarını kapat
      </button>
      {recent.map((message) => (
        <div
          key={message.id}
          className="pointer-events-none max-w-full rounded-2xl rounded-tr-sm bg-black/65 px-3 py-1.5 text-left text-[0.78rem] leading-snug text-white shadow-[0_6px_20px_rgba(0,0,0,.4)] backdrop-blur-sm"
        >
          <span className="mr-1 font-bold text-primary">{message.name}</span>
          <span className="break-words">{message.body}</span>
        </div>
      ))}
    </div>
  );
}
