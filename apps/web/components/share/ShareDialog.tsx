"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, Loader2, MessageCircle, Send, Share2, Users, X } from "lucide-react";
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

  useEffect(() => {
    if (!open) return;
    setTab("link");
    setQuery("");
    setUsers([]);
    setCommunityText(caption);
    setCommunityResult(null);
    void fetch("/api/conversations", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { conversations: [] }))
      .then((data: { conversations?: ConversationRow[] }) => setConversations(data.conversations ?? []))
      .catch(() => setConversations([]));
  }, [open, caption]);

  useEffect(() => {
    if (!open || tab !== "dm") return;
    if (query.trim().length < 2) {
      setUsers([]);
      return;
    }
    const controller = new AbortController();
    setLoadingUsers(true);
    const timer = window.setTimeout(() => {
      void fetch(`/api/search?type=users&q=${encodeURIComponent(query.trim())}`, {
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
      if (response.ok) {
        onOpenChange(false);
      }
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[var(--radius-sheet)] border border-border bg-card shadow-float sm:rounded-surface">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <p className="text-base font-semibold">Paylaş</p>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Kapat"
            className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        {anime ? (
          <div className="flex gap-3 border-b border-border/70 px-4 py-3">
            {anime.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- küçük kapak
              <img src={anime.coverUrl} alt="" className="h-16 w-12 shrink-0 rounded object-cover" loading="lazy" />
            ) : null}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{anime.title}</p>
              <p className="text-[0.7rem] text-muted-foreground">
                {anime.episodes ? `${anime.episodes} bölüm` : "Anime"}
                {anime.seasonYear ? ` · ${anime.seasonYear}` : ""}
              </p>
            </div>
          </div>
        ) : null}

        <div className="flex gap-1 border-b border-border/70 px-2 py-2">
          {(
            [
              ["link", "Bağlantı", Share2],
              ["dm", "Mesaj", MessageCircle],
              ["community", "Topluluk", Users],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={cn(
                "press flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium",
                tab === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {tab === "link" ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-control border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground break-all">
                {url}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="press inline-flex h-10 items-center justify-center gap-2 rounded-full bg-secondary text-sm font-semibold"
                >
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                  {copied ? "Kopyalandı" : "Kopyala"}
                </button>
                <button
                  type="button"
                  onClick={() => void shareNative()}
                  className="press inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
                >
                  <Share2 className="size-4" />
                  Paylaş
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}&url=${encodeURIComponent(url)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press inline-flex h-9 items-center gap-2 rounded-full bg-black px-3 text-xs font-semibold text-white"
                >
                  X
                </a>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof navigator.share === "function") void navigator.share({ title, url, text: caption });
                    else void copyLink();
                  }}
                  className="press inline-flex h-9 items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-orange-400 px-3 text-xs font-semibold text-white"
                >
                  Instagram
                </button>
              </div>
            </div>
          ) : null}

          {tab === "dm" ? (
            <div className="flex flex-col gap-3">
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Kullanıcı ara…"
                className="h-10 w-full rounded-control border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/40"
              />
              {loadingUsers ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : null}
              {query.trim().length >= 2 && users.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {users.map((user) => (
                    <li key={user.id}>
                      <button
                        type="button"
                        disabled={sendingTo !== null}
                        onClick={() => void startConversationAndSend(user)}
                        className="press flex w-full items-center gap-2.5 rounded-control px-2 py-2 text-left hover:bg-muted disabled:opacity-60"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold uppercase text-primary">
                          {user.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={user.image} alt="" className="size-full rounded-full object-cover" />
                          ) : (
                            (user.username ?? "?").slice(0, 1)
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">@{user.username ?? "kullanıcı"}</span>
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
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Son sohbetler</p>
                  {conversations.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">Henüz sohbet yok.</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {conversations.map((conversation) => (
                        <li key={conversation.id}>
                          <button
                            type="button"
                            disabled={sendingTo !== null}
                            onClick={() => void sendToConversation(conversation.id)}
                            className="press flex w-full items-center gap-2.5 rounded-control px-2 py-2 text-left hover:bg-muted disabled:opacity-60"
                          >
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold uppercase text-primary">
                              {conversation.peer.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={conversation.peer.image} alt="" className="size-full rounded-full object-cover" />
                              ) : (
                                (conversation.peer.username ?? "?").slice(0, 1)
                              )}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-medium">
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
                className="w-full resize-none rounded-control border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
                placeholder="Toplulukta paylaşılacak mesaj…"
              />
              {communityResult ? (
                <p className="text-sm text-muted-foreground">{communityResult}</p>
              ) : null}
              <button
                type="button"
                onClick={() => void shareCommunity()}
                disabled={communitySending}
                className="press inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {communitySending ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
                Toplulukta paylaş
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
