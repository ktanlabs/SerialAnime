"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  Send,
  Share2,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/core/cn";
import type { AnimeCard } from "@/lib/catalog/anime-card";

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  path: string;
  text?: string;
  anime?: AnimeCard | null;
}

interface UserResult {
  id: string;
  username: string | null;
  name?: string | null;
  image?: string | null;
}

interface ConversationRow {
  id: string;
  peer: { id: string; username: string | null; image: string | null };
}

/** Mobilde alt çubuk ve güvenli alanın üstünde açılır; masaüstünde ortada. */
export function ShareDialog({ open, onOpenChange, title, path, text, anime }: ShareDialogProps) {
  const url = useMemo(() => {
    if (typeof window === "undefined") return path;
    return new URL(path, window.location.origin).toString();
  }, [path]);
  const caption = text?.trim() || title;

  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<"link" | "dm" | "community">("link");
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<UserResult[]>([]);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [communityText, setCommunityText] = useState(caption);
  const [communitySending, setCommunitySending] = useState(false);
  const [communityResult, setCommunityResult] = useState<string | null>(null);

  // Pencere her açılışında sekme ve arama temizlenir (effect içinde senkron setState yerine türetilmiş durum).
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setTab("link");
      setQuery("");
      setUsers([]);
      setCommunityText(caption);
      setCommunityResult(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    void fetch("/api/conversations", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { conversations: [] }))
      .then((data: { conversations?: ConversationRow[] }) => setConversations(data.conversations ?? []))
      .catch(() => setConversations([]));
  }, [open, caption]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const userQueryActive = query.trim().length >= 2;
  const visibleUsers = userQueryActive ? users : [];

  useEffect(() => {
    if (!open || tab !== "dm") return;
    const term = query.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoadingUsers(true);
      void fetch(`/api/search?type=users&q=${encodeURIComponent(term)}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : { results: [] }))
        .then((data: { results?: UserResult[] }) => setUsers(data.results ?? []))
        .catch(() => setUsers([]))
        .finally(() => setLoadingUsers(false));
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, tab, query]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Pano izni yoksa sessizce geç.
    }
  }

  async function sendToConversation(conversationId: string) {
    setSendingTo(conversationId);
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: caption, animeId: anime?.id ?? null }),
      });
      if (response.ok) onOpenChange(false);
    } finally {
      setSendingTo(null);
    }
  }

  async function startConversationAndSend(user: UserResult) {
    if (!user.username) return;
    setSendingTo(user.id);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user.username }),
      });
      if (!response.ok) return;
      const data = (await response.json()) as { conversationId?: string };
      if (data.conversationId) await sendToConversation(data.conversationId);
    } finally {
      setSendingTo(null);
    }
  }

  async function shareNative() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url, text: caption });
        onOpenChange(false);
        return;
      } catch {
        // İptal edildi.
      }
    }
    await copyLink();
  }

  async function shareCommunity() {
    setCommunitySending(true);
    setCommunityResult(null);
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: communityText, animeId: anime?.id ?? null }),
      });
      if (response.ok) {
        setCommunityResult("Toplulukta paylaşıldı.");
        window.setTimeout(() => onOpenChange(false), 900);
      } else {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setCommunityResult(data.error ?? "Paylaşım başarısız.");
      }
    } catch {
      setCommunityResult("Bağlantı kurulamadı.");
    } finally {
      setCommunitySending(false);
    }
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Paylaş"
      onClick={(event) => {
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      <div
        className="flex max-h-[min(88dvh,calc(100dvh-var(--tabbar-h)-env(safe-area-inset-bottom,0px)-0.5rem))] w-full max-w-md flex-col overflow-hidden rounded-t-[1.75rem] border border-border bg-card shadow-float sm:max-h-[85dvh] sm:rounded-[1.6rem]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 pb-3 pt-1 sm:pt-4">
          <div className="min-w-0">
            <p className="text-[1.05rem] font-bold tracking-tight">Paylaş</p>
            <p className="truncate text-xs text-muted-foreground">{title}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Kapat"
            className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {anime ? (
          <div className="mx-4 mt-3 flex gap-3 rounded-2xl border border-border/70 bg-secondary/40 p-2.5">
            {anime.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- küçük kapak
              <img src={anime.coverUrl} alt="" className="h-[4.5rem] w-12 shrink-0 rounded-lg object-cover" loading="lazy" />
            ) : null}
            <div className="min-w-0 self-center">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{anime.title}</p>
              <p className="mt-0.5 text-[0.7rem] text-muted-foreground">
                {anime.episodes ? `${anime.episodes} bölüm` : "Anime"}
                {anime.seasonYear ? ` · ${anime.seasonYear}` : ""}
              </p>
            </div>
          </div>
        ) : null}

        <div className="mx-4 mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-secondary/70 p-1">
          {(
            [
              ["link", "Bağlantı", Link2],
              ["dm", "Mesaj", MessageCircle],
              ["community", "Topluluk", Users],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={cn(
                "press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-[0.8125rem] font-semibold transition-colors",
                tab === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-3">
          {tab === "link" ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 rounded-2xl border border-border bg-background/60 p-1.5 pl-3">
                <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <p className="min-w-0 flex-1 break-all text-xs text-muted-foreground sm:truncate">{url}</p>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground"
                >
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  {copied ? "Kopyalandı" : "Kopyala"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void shareNative()}
                  className="press inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-secondary text-sm font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  Sistem paylaşımı
                </button>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}&url=${encodeURIComponent(url)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-black text-sm font-semibold text-white"
                >
                  <span aria-hidden="true" className="text-base font-bold">X</span>
                  X&apos;te paylaş
                </a>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
                <Share2 className="size-4 shrink-0" aria-hidden="true" />
                Bağlantı; anime, bölüm ve oda bilgisiyle özel bir kart olarak görünür.
              </div>
            </div>
          ) : null}

          {tab === "dm" ? (
            <div className="flex flex-col gap-3">
              <div className="relative">
                <MessageCircle
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Kullanıcı ara…"
                  aria-label="Kullanıcı ara"
                  className="h-11 w-full rounded-2xl border border-border bg-background pl-9 pr-3 text-base outline-none focus:border-ring focus:ring-2 focus:ring-primary/25"
                />
              </div>
              {userQueryActive && loadingUsers ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : null}
              {visibleUsers.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {visibleUsers.map((user) => (
                    <li key={user.id}>
                      <button
                        type="button"
                        disabled={sendingTo !== null}
                        onClick={() => void startConversationAndSend(user)}
                        className="press flex w-full items-center gap-2.5 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-muted disabled:opacity-60"
                      >
                        <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/15 text-sm font-bold uppercase text-primary">
                          {user.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={user.image} alt="" className="size-full rounded-full object-cover" />
                          ) : (
                            (user.username ?? "?").slice(0, 1)
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">@{user.username ?? "kullanıcı"}</span>
                          {user.name ? <span className="block truncate text-xs text-muted-foreground">{user.name}</span> : null}
                        </span>
                        {sendingTo === user.id ? (
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        ) : (
                          <Send className="size-4 text-muted-foreground" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {query.trim().length < 2 ? (
                <div>
                  <p className="mb-2 px-1 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Son sohbetler
                  </p>
                  {conversations.length === 0 ? (
                    <p className="py-5 text-center text-sm text-muted-foreground">Henüz sohbet yok.</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {conversations.map((conversation) => (
                        <li key={conversation.id}>
                          <button
                            type="button"
                            disabled={sendingTo !== null}
                            onClick={() => void sendToConversation(conversation.id)}
                            className="press flex w-full items-center gap-2.5 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-muted disabled:opacity-60"
                          >
                            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/15 text-sm font-bold uppercase text-primary">
                              {conversation.peer.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={conversation.peer.image} alt="" className="size-full rounded-full object-cover" />
                              ) : (
                                (conversation.peer.username ?? "?").slice(0, 1)
                              )}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                              @{conversation.peer.username ?? "kullanıcı"}
                            </span>
                            {sendingTo === conversation.id ? (
                              <Loader2 className="size-4 animate-spin text-muted-foreground" />
                            ) : (
                              <Send className="size-4 text-muted-foreground" />
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {tab === "community" ? (
            <div className="flex flex-col gap-3">
              <textarea
                value={communityText}
                onChange={(event) => setCommunityText(event.target.value)}
                rows={4}
                className="w-full resize-none rounded-2xl border border-border bg-background px-3 py-2.5 text-base outline-none focus:border-ring focus:ring-2 focus:ring-primary/25"
                placeholder="Toplulukta paylaşılacak mesaj…"
                aria-label="Topluluk mesajı"
              />
              {communityResult ? <p className="px-1 text-sm text-muted-foreground">{communityResult}</p> : null}
              <button
                type="button"
                onClick={() => void shareCommunity()}
                disabled={communitySending}
                className="press inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {communitySending ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
                Toplulukta paylaş
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}