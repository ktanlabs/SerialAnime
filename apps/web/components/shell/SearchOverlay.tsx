"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Clock, Mic, Search, X } from "lucide-react";
import { FORMAT_LABELS, labelOf, relativeTimeTr } from "@serialanime/shared";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import type { AnimeCardData } from "@/lib/catalog/catalog";

const RECENT_KEY = "serialanime:recent-searches";
const NO_RECENT: string[] = [];

/**
 * Son aramalar bu cihazda (localStorage) tutulur. Okuma `useSyncExternalStore` ile yapılır:
 * sunucuda boş liste, istemcide gerçek liste — hidrasyon uyuşmazlığı olmaz.
 */
let recentCache: string[] | null = null;
const recentListeners = new Set<() => void>();

function readRecent(): string[] {
  if (recentCache !== null) return recentCache;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    recentCache = Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string").slice(0, 6)
      : [];
  } catch {
    recentCache = [];
  }
  return recentCache;
}

function subscribeRecent(listener: () => void) {
  recentListeners.add(listener);
  const onStorage = () => {
    recentCache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    recentListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function writeRecent(next: string[]) {
  recentCache = next;
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Depolama kapalıysa liste yalnızca bu oturumda yaşar.
  }
  for (const listener of recentListeners) listener();
}

const SEARCH_TABS = ["Anime", "Kullanıcı", "Gönderi", "Liste"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];

const TAB_TYPES: Record<SearchTab, "anime" | "users" | "posts" | "lists"> = {
  Anime: "anime",
  Kullanıcı: "users",
  Gönderi: "posts",
  Liste: "lists",
};

interface SearchOverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SearchHit =
  | { kind: "anime"; key: string; anime: AnimeCardData }
  | { kind: "user"; key: string; username: string; name: string; image: string | null }
  | { kind: "post"; key: string; id: string; body: string; createdAt: string; authorUsername: string | null }
  | { kind: "list"; key: string; slug: string; name: string; ownerUsername: string | null; itemCount: number };

/** `items=null` → arama yapılamadı. */
type SearchResult = { tab: SearchTab; query: string; items: SearchHit[] | null };

/**
 * Tam ekran arama. Dört sekme de canlı: Anime (`/api/search`), Kullanıcı, Gönderi ve Liste.
 * Görünürlük (18+ filtresi, gizli hesap, özel liste) sunucuda uygulanır; istemci yalnızca gösterir.
 */
export function SearchOverlay({ open, onOpenChange }: SearchOverlayProps) {
  const [tab, setTab] = useState<SearchTab>("Anime");
  const [query, setQuery] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);
  const recent = useSyncExternalStore(subscribeRecent, readRecent, () => NO_RECENT);

  const trimmed = query.trim();
  const searchable = trimmed.length >= 2;

  function remember(value: string) {
    const next = [value, ...recent.filter((item) => item.toLocaleLowerCase("tr") !== value.toLocaleLowerCase("tr"))].slice(0, 6);
    writeRecent(next);
  }

  function clearRecent() {
    writeRecent([]);
  }

  useEffect(() => {
    if (!searchable) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?type=${TAB_TYPES[tab]}&q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("search_failed");
        const data = (await response.json()) as { results?: unknown[] };
        setResult({ tab, query: trimmed, items: toHits(tab, data.results ?? []) });
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) return;
        setResult({ tab, query: trimmed, items: null });
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, searchable, tab]);

  const current = searchable && result?.query === trimmed && result.tab === tab ? result : null;

  function toggleVoice() {
    type SpeechRecognitionInstance = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult:
        | ((event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void)
        | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
    };
    type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = "tr-TR";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) setQuery(transcript.trim());
      recognitionRef.current = null;
      setListening(false);
    };
    recognition.onerror = () => {
      recognitionRef.current = null;
      setListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Ara"
      hideTitle
      contentClassName="fade-scale safe-top safe-bottom inset-0 flex flex-col bg-bg text-foreground"
    >
      <div className="flex items-center gap-2 px-4 py-2">
        <label className="relative flex-1">
          <span className="sr-only">Ara</span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="search"
            inputMode="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Anime, kullanıcı, gönderi veya liste"
            className="h-12 w-full rounded-control bg-muted/50 pl-12 pr-4 text-base text-foreground ring-1 ring-foreground/10 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <button
          type="button"
          onClick={toggleVoice}
          aria-pressed={listening}
          aria-label="Sesle ara"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Mic className={`size-5 ${listening ? "text-primary" : ""}`} aria-hidden="true" />
        </button>
        <SheetClose className="h-11 shrink-0 rounded-control px-3 text-sm font-semibold text-primary">Vazgeç</SheetClose>
      </div>

      <div role="tablist" aria-label="Arama türü" className="rail gap-2 px-4 pb-3">
        {SEARCH_TABS.map((name) => (
          <button
            key={name}
            role="tab"
            type="button"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className="chip"
          >
            {name}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="flex-1 overflow-y-auto px-4 pb-6" aria-live="polite">
        {trimmed.length < 2 ? (
          recent.length > 0 ? (
            <div className="px-1 py-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-muted-foreground">Son aramalar</h2>
                <button
                  type="button"
                  onClick={clearRecent}
                  className="press inline-flex h-9 items-center gap-1 rounded-control px-2 text-sm font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  Temizle
                </button>
              </div>
              <ul className="mt-2 flex flex-wrap gap-2">
                {recent.map((value) => (
                  <li key={value}>
                    <button
                      type="button"
                      onClick={() => setQuery(value)}
                      className="press inline-flex h-10 max-w-full items-center gap-1.5 rounded-control bg-muted/50 px-3 text-sm font-medium ring-1 ring-foreground/8 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <span className="truncate">{value}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="px-2 py-10 text-center text-sm text-muted-foreground">Aramak için en az 2 harf yaz.</p>
          )
        ) : current === null ? (
          <p className="rounded-surface bg-muted/30 px-4 py-10 text-center text-sm text-muted-foreground">Aranıyor…</p>
        ) : current.items === null ? (
          <p className="rounded-surface bg-destructive/10 px-4 py-10 text-center text-sm text-destructive">
            Arama şu an yapılamıyor. Biraz sonra tekrar dene.
          </p>
        ) : current.items.length === 0 ? (
          <p className="rounded-surface bg-muted/30 px-4 py-10 text-center text-sm text-muted-foreground">
            &ldquo;{trimmed}&rdquo; için sonuç bulunamadı.
          </p>
        ) : (
          <ul className="overflow-hidden divide-y divide-border/60 rounded-surface bg-card ring-1 ring-foreground/10">
            {current.items.map((hit) => (
              // Sonuca dokununca arama katmanı kapanır: yön değişimi tek başına katmanı kapatmıyor.
              <li
                key={hit.key}
                onClick={() => {
                  remember(trimmed);
                  onOpenChange(false);
                }}
              >
                <SheetClose asChild>
                  <HitRow hit={hit} />
                </SheetClose>
              </li>
            ))}
          </ul>
        )}

        {/* Katalogda süzgeçli tam liste: arama katmanı yalnızca ilk sonuçları gösterir. */}
        {tab === "Anime" && (current?.items?.length ?? 0) > 0 ? (
          <Link
            href={`/anime?q=${encodeURIComponent(trimmed)}`}
            onClick={() => {
              remember(trimmed);
              onOpenChange(false);
            }}
            className="press mt-2 flex h-11 items-center justify-center rounded-control bg-muted/40 text-sm font-semibold text-primary ring-1 ring-foreground/8 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Katalogda tüm sonuçları gör
          </Link>
        ) : null}
      </div>
    </Sheet>
  );
}

function HitRow({ hit }: { hit: SearchHit }) {
  if (hit.kind === "anime") {
    return (
      <Link
        href={`/anime/${hit.anime.slug}`}
        className="flex items-center gap-3 p-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-control bg-muted">
          {hit.anime.coverUrl ? (
            <Image src={hit.anime.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
          ) : null}
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 font-semibold">{hit.anime.title}</span>
          <span className="text-sm text-muted-foreground">
            {[labelOf(FORMAT_LABELS, hit.anime.format), hit.anime.seasonYear].filter(Boolean).join(" · ")}
          </span>
        </span>
      </Link>
    );
  }

  if (hit.kind === "user") {
    return (
      <Link
        href={`/u/${hit.username}`}
        className="flex items-center gap-3 p-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-muted">
          {hit.image ? <Image src={hit.image} alt="" fill unoptimized sizes="44px" className="object-cover" /> : null}
        </span>
        <span className="min-w-0">
          <span className="block font-semibold">@{hit.username}</span>
          <span className="line-clamp-1 text-sm text-muted-foreground">{hit.name}</span>
        </span>
      </Link>
    );
  }

  if (hit.kind === "post") {
    return (
      <Link
        href={`/topluluk/gonderi/${hit.id}`}
        className="block p-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="text-sm text-muted-foreground">
          @{hit.authorUsername ?? "kullanıcı"} · {relativeTimeTr(hit.createdAt)}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[0.95rem] leading-snug">{hit.body}</span>
      </Link>
    );
  }

  return (
    <Link
      href={`/liste/${hit.slug}`}
      className="block p-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="block font-semibold">{hit.name}</span>
      <span className="text-sm text-muted-foreground">
        @{hit.ownerUsername ?? "kullanıcı"} · {hit.itemCount} anime
      </span>
    </Link>
  );
}

/** API yanıtlarını (sekmenin türüne göre) tek bir `SearchHit` listesine çevirir. */
function toHits(tab: SearchTab, results: unknown[]): SearchHit[] {
  if (tab === "Kullanıcı") {
    return (results as { username: string; name: string; image: string | null }[]).map((user) => ({
      kind: "user",
      key: `u:${user.username}`,
      ...user,
    }));
  }
  if (tab === "Gönderi") {
    return (results as { id: string; body: string; createdAt: string; authorUsername: string | null }[]).map((post) => ({
      kind: "post",
      key: `p:${post.id}`,
      ...post,
    }));
  }
  if (tab === "Liste") {
    return (
      results as { id: number; slug: string; name: string; ownerUsername: string | null; itemCount: number }[]
    ).map((list) => ({ kind: "list", key: `l:${list.id}`, ...list }));
  }
  return (results as AnimeCardData[]).map((anime) => ({ kind: "anime", key: `a:${anime.id}`, anime }));
}
