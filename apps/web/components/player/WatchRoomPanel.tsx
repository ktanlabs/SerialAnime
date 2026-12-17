"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Globe,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Radio,
  Send,
  Settings2,
  Share2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { roomErrorText, type WatchRoom } from "@/lib/player/room-client";
import { ShareDialog } from "@/components/share/ShareDialog";
import type { AnimeCard } from "@/lib/catalog/anime-card";
import { cn } from "@/lib/core/cn";
import { useInteractionLock } from "@/components/system/AccountStatusProvider";

interface WatchRoomPanelProps {
  open: boolean;
  onClose: () => void;
  room: WatchRoom;
  animeId: number;
  episodeNumber: number;
  title: string;
  signedIn: boolean;
  sharePath: string;
  anime?: AnimeCard | null;
}

const VISIBILITY_OPTIONS = [
  {
    value: "link",
    label: "Bağlantı ile",
    description: "Davet bağlantısını bilen herkes katılır.",
    icon: Link2,
  },
  {
    value: "public",
    label: "Herkese açık",
    description: "Oda topluluk listesinde görünür.",
    icon: Globe,
  },
  {
    value: "private",
    label: "Şifreli",
    description: "Yalnızca şifreyi girenler girebilir.",
    icon: Lock,
  },
] as const;

const inputClass =
  "h-11 w-full rounded-xl border border-white/12 bg-white/[0.07] px-3.5 text-base text-white outline-none transition-colors placeholder:text-white/35 focus:border-primary/70 focus:bg-white/[0.1] focus:ring-2 focus:ring-primary/25 disabled:opacity-50 sm:text-sm";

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
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-white/70">Kimler girebilir</span>
        <select value={visibility} onChange={(event) => setVisibility(event.target.value as typeof visibility)} className={inputClass}>
          <option value="link">Bağlantıyla giren</option>
          <option value="public">Herkese açık (toplulukta listelenir)</option>
          <option value="private">Yalnızca şifreyle</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-white/70">Kişi sayısı</span>
          <input
            type="number"
            min={2}
            max={50}
            value={maxMembers}
            onChange={(event) => setMaxMembers(Number(event.target.value))}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-white/70">Yeni şifre</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={current.hasPassword ? "Değiştir" : "İsteğe bağlı"}
            autoComplete="new-password"
            className={inputClass}
          />
        </label>
      </div>
      <label className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
        <span className="text-sm font-semibold text-white/85">Sohbet açık</span>
        <input
          type="checkbox"
          checked={chatEnabled}
          onChange={(event) => setChatEnabled(event.target.checked)}
          className="size-5 accent-[var(--primary)]"
        />
      </label>
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
          Kaydet
        </button>
        <button
          type="button"
          onClick={() => void room.closeRoom()}
          className="rounded-xl px-3 py-2 text-sm font-semibold text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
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
  const lock = useInteractionLock();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const nearBottom = list.scrollTop + list.clientHeight >= list.scrollHeight - 96;
    if (!nearBottom && room.messages.length > 1) return;
    const frame = window.requestAnimationFrame(() => {
      list.scrollTop = list.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [room.messages.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value || disabled || lock.locked) return;
    setText("");
    await room.sendMessage(value);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black/25">
      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-scroll overscroll-y-contain px-3 py-3 touch-pan-y">
        {room.messages.length === 0 ? (
          <div className="flex h-full min-h-24 flex-col items-center justify-center gap-1.5 px-4 text-center">
            <MessageCircle className="size-5 text-white/30" aria-hidden="true" />
            <p className="text-xs text-white/50">Henüz mesaj yok. İlk mesajı sen yaz.</p>
          </div>
        ) : (
          room.messages.slice(-50).map((message) => (
            <div key={message.id} className="flex items-start gap-2">
              <span
                className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-[0.65rem] font-bold uppercase text-white/80"
                aria-hidden="true"
              >
                {message.name.slice(0, 1)}
              </span>
              <div className="min-w-0 rounded-2xl rounded-tl-md bg-white/[0.09] px-3 py-1.5">
                <p className="text-[0.68rem] font-bold text-primary">{message.name}</p>
                <p className="break-words text-[0.83rem] leading-snug text-white/90">{message.body}</p>
              </div>
            </div>
          ))
        )}
      </div>
      <form
        onSubmit={submit}
        className="shrink-0 border-t border-white/10 bg-black/45 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] z-10"
      >
        {lock.locked ? (
          <p role="status" className="mb-1.5 text-[0.7rem] leading-snug text-white/65">
            <span className="font-semibold text-white/85">Sohbet kilitli.</span> {lock.reason}
          </p>
        ) : null}
        <div
          className={cn(
            "flex items-end gap-1.5 rounded-2xl border border-white/12 bg-white/[0.08] p-1 pl-3 transition-colors focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/25",
            lock.locked && "pointer-events-none opacity-50",
          )}
        >
          <label htmlFor="room-chat-input" className="sr-only">
            Oda sohbeti
          </label>
          <input
            id="room-chat-input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onFocus={(event) => {
              const target = event.currentTarget;
              window.setTimeout(() => target.scrollIntoView({ block: "nearest" }), 250);
            }}
            placeholder={lock.locked ? "Sohbet kısıtlaması var" : disabled ? "Sohbet bu odada kapalı" : "Mesaj yaz…"}
            maxLength={240}
            disabled={disabled || lock.locked}
            enterKeyHint="send"
            autoComplete="off"
            className="min-h-9 min-w-0 flex-1 bg-transparent py-1.5 text-base text-white outline-none placeholder:text-white/40 disabled:opacity-50 sm:text-sm"
          />
          <button
            type="submit"
            disabled={disabled || text.trim().length === 0}
            aria-label="Gönder"
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition-all hover:brightness-110 active:scale-95 disabled:bg-white/10 disabled:text-white/35"
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * "Oda ile izle" paneli.
 *
 * Sekmeler: oda kur · koda katıl · (odadaysa) oda bilgisi. Oda sahibi ayarları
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
  anime = null,
}: WatchRoomPanelProps) {
  const [tab, setTab] = useState<"create" | "join">("create");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const [visibility, setVisibility] = useState<"public" | "link" | "private">("link");
  const [password, setPassword] = useState("");
  const [maxMembers, setMaxMembers] = useState(12);
  const [chatEnabled, setChatEnabled] = useState(true);
  const [joinCode, setJoinCode] = useState("");
  const [joinPassword, setJoinPassword] = useState("");

  // Panel her açılışında eski hata mesajı temizlenir (effect içinde senkron setState yerine türetilmiş durum).
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setError(null);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const roomUrl = room.code ? `${origin}/oda/${room.code}` : "";
  const shareText = room.code
    ? `${title} · ${episodeNumber}. bölümü birlikte izliyoruz. Katıl: ${roomUrl} (oda kodu: ${room.code})`
    : "";

  async function copyLink() {
    if (!roomUrl) return;
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (visibility === "private" && password.trim().length < 4) {
      setError("Şifreli oda için en az 4 karakterlik bir şifre gir.");
      return;
    }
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

  const inRoom = Boolean(room.code && room.room);

  return createPortal(
    <>
      <button
        type="button"
        aria-label="Paneli kapat"
        onClick={onClose}
        className="fixed inset-0 z-[110] h-[100dvh] w-screen cursor-default bg-black/70 backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="İzleme odası"
        className="fixed left-1/2 top-1/2 z-[120] flex max-h-[min(88dvh,44rem)] w-[min(27rem,calc(100vw-1.25rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[1.6rem] border border-white/12 bg-[#101014] text-white shadow-[0_24px_80px_rgba(0,0,0,.75)]"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary" aria-hidden="true">
              <Users className="size-4.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[0.95rem] font-bold leading-tight">Oda ile izle</p>
              <p className="truncate text-[0.7rem] text-white/50">
                {title} · {episodeNumber}. Bölüm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Paneli kapat"
            className="grid size-10 shrink-0 place-items-center rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {!signedIn ? (
          <div className="space-y-3 p-4 text-sm">
            <p className="text-white/75">Odaya katılmak ve sohbet etmek için giriş yapmalısın.</p>
            <Link
              href={`/giris?donus=${encodeURIComponent(sharePath)}`}
              className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Giriş yap
            </Link>
          </div>
        ) : inRoom ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
              <div className="min-w-0">
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-white/45">Oda kodu</p>
                <p className="select-all font-mono text-[1.75rem] font-extrabold leading-tight tracking-[0.18em] text-white">
                  {room.code}
                </p>
              </div>
              <button
                type="button"
                onClick={copyLink}
                className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-semibold transition-colors hover:bg-white/20"
              >
                {copied ? <Check className="size-4 text-primary" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? "Kopyalandı" : "Bağlantıyı kopyala"}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[0.72rem]">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold">
                <Users className="size-3.5" aria-hidden="true" />
                {room.state?.members.length ?? 1}/{room.room?.maxMembers ?? 12}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold">
                <Radio className="size-3.5 text-primary" aria-hidden="true" />
                {room.state?.self.isHost ? "Oynatmayı sen yönetiyorsun" : "Oda sahibini takip ediyorsun"}
              </span>
              {room.room?.visibility === "public" ? (
                <span className="rounded-full bg-primary/20 px-2.5 py-1 font-semibold text-primary">Herkese açık</span>
              ) : null}
              {room.room?.hasPassword ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold">
                  <Lock className="size-3" aria-hidden="true" />
                  Şifreli
                </span>
              ) : null}
            </div>

            {room.error === "room_closed" ? (
              <p className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-200">Oda kapandı.</p>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Share2 className="size-4" aria-hidden="true" />
                Davet et
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen((value) => !value)}
                aria-expanded={settingsOpen}
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/10 text-sm font-semibold transition-colors hover:bg-white/20"
              >
                <Settings2 className="size-4" aria-hidden="true" />
                Oda ayarları
              </button>
            </div>

            {settingsOpen && room.state?.self.isHost ? (
              <div className="mt-3">
                <RoomSettingsForm room={room} onError={setError} />
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
                {error}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
              <Link
                href={`/topluluk?paylas=${encodeURIComponent(shareText)}`}
                className="press inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <MessageCircle className="size-3.5" aria-hidden="true" />
                Toplulukta paylaş
              </Link>
              <button
                type="button"
                onClick={() => void room.leave()}
                className="press inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-white/65 transition-colors hover:bg-red-500/15 hover:text-red-200"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                Odadan ayrıl
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mx-4 mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-white/[0.06] p-1">
              {(
                [
                  ["create", "Oda kur", Sparkles],
                  ["join", "Koda katıl", Users],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setTab(value);
                    setError(null);
                  }}
                  aria-pressed={tab === value}
                  className={cn(
                    "press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors",
                    tab === value ? "bg-white text-[#101014]" : "text-white/60 hover:text-white",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-4">
              {tab === "create" ? (
                <form onSubmit={handleCreate} className="flex flex-col gap-4">
                  <p className="text-[0.8125rem] leading-relaxed text-white/60">
                    Aynı bölümü arkadaşlarınla eş zamanlı izle. Sen duraklatınca herkes durur, sen sarınca herkes sarar.
                  </p>

                  <fieldset>
                    <legend className="mb-1.5 text-xs font-bold uppercase tracking-[0.1em] text-white/45">
                      Kimler katılabilir?
                    </legend>
                    <div className="flex flex-col gap-1.5">
                      {VISIBILITY_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        const active = visibility === option.value;
                        return (
                          <label
                            key={option.value}
                            className={cn(
                              "flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-colors",
                              active
                                ? "border-primary/70 bg-primary/10"
                                : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]",
                            )}
                          >
                            <input
                              type="radio"
                              name="room-visibility"
                              value={option.value}
                              checked={active}
                              onChange={() => setVisibility(option.value)}
                              className="sr-only"
                            />
                            <span
                              className={cn(
                                "grid size-9 shrink-0 place-items-center rounded-xl",
                                active ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70",
                              )}
                              aria-hidden="true"
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold">{option.label}</span>
                              <span className="mt-0.5 block text-xs leading-snug text-white/50">{option.description}</span>
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                                active ? "border-primary bg-primary text-primary-foreground" : "border-white/25",
                              )}
                              aria-hidden="true"
                            >
                              {active ? <Check className="size-3" /> : null}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  {visibility === "private" ? (
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-white/70">Oda şifresi</span>
                      <input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="En az 4 karakter"
                        autoComplete="new-password"
                        className={inputClass}
                      />
                    </label>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-white/70">Kişi sayısı</span>
                      <input
                        type="number"
                        min={2}
                        max={50}
                        value={maxMembers}
                        onChange={(event) => setMaxMembers(Math.min(50, Math.max(2, Number(event.target.value) || 2)))}
                        className={inputClass}
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 self-end rounded-xl border border-white/12 bg-white/[0.07] px-3.5 py-2.5">
                      <span className="text-sm font-semibold text-white/85">Sohbet</span>
                      <input
                        type="checkbox"
                        checked={chatEnabled}
                        onChange={(event) => setChatEnabled(event.target.checked)}
                        className="size-5 accent-[var(--primary)]"
                      />
                    </label>
                  </div>

                  {error ? (
                    <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-bold text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Users className="size-4" aria-hidden="true" />}
                    Odayı oluştur
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoin} className="flex flex-col gap-4">
                  <p className="text-[0.8125rem] leading-relaxed text-white/60">
                    Arkadaşının gönderdiği oda kodunu gir. Bağlantıya tıkladıysan odaya zaten katılırsın.
                  </p>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-white/70">Oda kodu</span>
                    <input
                      value={joinCode}
                      onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))}
                      placeholder="ÖRN. 7K3M9P"
                      autoCapitalize="characters"
                      autoComplete="off"
                      inputMode="text"
                      className={cn(inputClass, "text-center font-mono text-lg font-bold tracking-[0.22em] placeholder:text-sm placeholder:font-normal placeholder:tracking-normal")}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-white/70">
                      Şifre <span className="font-normal text-white/40">(varsa)</span>
                    </span>
                    <input
                      type="password"
                      value={joinPassword}
                      onChange={(event) => setJoinPassword(event.target.value)}
                      placeholder="Şifresiz odada boş bırak"
                      autoComplete="off"
                      className={inputClass}
                    />
                  </label>

                  {error ? (
                    <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={busy || joinCode.trim().length < 4}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-bold text-primary-foreground transition-[opacity,transform] hover:opacity-90 active:scale-[0.99] disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Users className="size-4" aria-hidden="true" />}
                    Odaya katıl
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>

      {inRoom ? (
        <ShareDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          title={`${title} · ${episodeNumber}. Bölüm`}
          path={room.code ? `/oda/${room.code}` : sharePath}
          text={shareText}
          anime={anime}
        />
      ) : null}
    </>,
    document.body,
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