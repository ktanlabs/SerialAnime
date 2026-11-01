"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import type { AnimeCardData } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";

const SEARCH_TABS = ["Anime", "Kullanıcı", "Gönderi", "Liste"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];

interface SearchOverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SearchResult = { query: string; items: AnimeCardData[] | null }; // items=null → hata

/**
 * Tam ekran arama. Faz 2: Anime sekmesi canlı (`/api/search`, 18+ filtresi sunucuda).
 * Kullanıcı / Gönderi / Liste sekmeleri ilgili fazlarda açılır.
 */
export function SearchOverlay({ open, onOpenChange }: SearchOverlayProps) {
  const [tab, setTab] = useState<SearchTab>("Anime");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);

  const trimmed = query.trim();
  const searchable = tab === "Anime" && trimmed.length >= 2;

  useEffect(() => {
    if (!searchable) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        if (!response.ok) throw new Error("search_failed");
        const data = (await response.json()) as { results: AnimeCardData[] };
        setResult({ query: trimmed, items: data.results });
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) return;
        setResult({ query: trimmed, items: null });
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, searchable]);

  const current = searchable && result?.query === trimmed ? result : null;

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
            className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted"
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
            className="h-12 w-full rounded-full border border-line bg-surface pl-12 pr-4 text-fg outline-none placeholder:text-muted focus:border-accent"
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
              tab === name ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted",
            )}
          >
            {name}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="flex-1 overflow-y-auto px-4 pb-6" aria-live="polite">
        {tab !== "Anime" ? (
          <p className="px-2 py-10 text-center text-sm text-muted">
            {tab} araması yakında açılıyor.
          </p>
        ) : trimmed.length < 2 ? (
          <p className="px-2 py-10 text-center text-sm text-muted">Aramak için en az 2 harf yaz.</p>
        ) : current === null ? (
          <p className="px-2 py-10 text-center text-sm text-muted">Aranıyor…</p>
        ) : current.items === null ? (
          <p className="px-2 py-10 text-center text-sm text-danger">Arama şu an yapılamıyor. Biraz sonra tekrar dene.</p>
        ) : current.items.length === 0 ? (
          <p className="px-2 py-10 text-center text-sm text-muted">&ldquo;{trimmed}&rdquo; için sonuç bulunamadı.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {current.items.map((anime) => (
              <li key={anime.id}>
                <SheetClose asChild>
                  <Link href={`/anime/${anime.slug}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                    <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                      {anime.coverUrl ? (
                        <Image src={anime.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 font-semibold">{anime.title}</span>
                      <span className="text-sm text-muted">
                        {[labelOf(FORMAT_LABELS, anime.format), anime.seasonYear].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </Link>
                </SheetClose>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
