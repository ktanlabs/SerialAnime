"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { FORMAT_LABELS, labelOf, relativeTimeTr } from "@serialanime/shared";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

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
  const [result, setResult] = useState<SearchResult | null>(null);

  const trimmed = query.trim();
  const searchable = trimmed.length >= 2;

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

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Ara"
      hideTitle
      contentClassName="fade-scale safe-top safe-bottom inset-0 flex flex-col bg-bg text-fg"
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
            className="h-12 w-full rounded-full border border-line bg-surface pl-12 pr-4 text-fg outline-none placeholder:text-muted-foreground focus:border-accent"
          />
        </label>
        <SheetClose className="h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-accent">Vazgeç</SheetClose>
      </div>

      <div role="tablist" aria-label="Arama türü" className="flex gap-2 overflow-x-auto px-4 pb-3">
        {SEARCH_TABS.map((name) => (
          <button
            key={name}
            role="tab"
            type="button"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
            className={cn(
              "h-9 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
              tab === name ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted-foreground",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="flex-1 overflow-y-auto px-4 pb-6" aria-live="polite">
        {trimmed.length < 2 ? (
          <p className="px-2 py-10 text-center text-sm text-muted-foreground">Aramak için en az 2 harf yaz.</p>
        ) : current === null ? (
          <p className="px-2 py-10 text-center text-sm text-muted-foreground">Aranıyor…</p>
        ) : current.items === null ? (
          <p className="px-2 py-10 text-center text-sm text-danger">Arama şu an yapılamıyor. Biraz sonra tekrar dene.</p>
        ) : current.items.length === 0 ? (
          <p className="px-2 py-10 text-center text-sm text-muted-foreground">&ldquo;{trimmed}&rdquo; için sonuç bulunamadı.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {current.items.map((hit) => (
              // Sonuca dokununca arama katmanı kapanır: yön değişimi tek başına katmanı kapatmıyor.
              <li key={hit.key} onClick={() => onOpenChange(false)}>
                <SheetClose asChild>
                  <HitRow hit={hit} />
                </SheetClose>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}

function HitRow({ hit }: { hit: SearchHit }) {
  if (hit.kind === "anime") {
    return (
      <Link href={`/anime/${hit.anime.slug}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
        <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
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
      <Link href={`/u/${hit.username}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
        <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-surface-2">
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
      <Link href={`/topluluk/gonderi/${hit.id}`} className="block rounded-xl p-2 hover:bg-surface-2">
        <span className="text-sm text-muted-foreground">
          @{hit.authorUsername ?? "kullanıcı"} · {relativeTimeTr(hit.createdAt)}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[0.95rem] leading-snug">{hit.body}</span>
      </Link>
    );
  }

  return (
    <Link href={`/liste/${hit.slug}`} className="block rounded-xl p-2 hover:bg-surface-2">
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
