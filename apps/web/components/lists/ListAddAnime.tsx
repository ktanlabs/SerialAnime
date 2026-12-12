"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import type { EditableListItem } from "@/components/lists/ListItemRow";

interface SearchHit {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  seasonYear: number | null;
}

interface ListAddAnimeProps {
  listId: number;
  existingIds: number[];
  onAdded: (item: EditableListItem) => void;
}

const ADD_ERRORS: Record<string, string> = {
  list_full: "Liste dolu; yeni anime eklemek için önce birini kaldır.",
  already_in_list: "Bu anime zaten listede.",
  not_found: "Bu anime bulunamadı.",
};

/** Listeye anime arayarak ekleme: yazdıkça arar (300 ms bekler), sonuçtan tek dokunuşla ekler. */
export function ListAddAnime({ listId, existingIds, onAdded }: ListAddAnimeProps) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "danger" | "muted"; text: string } | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { results?: SearchHit[] };
        setHits((data.results ?? []).slice(0, 8));
        setMessage(null);
      } catch (error) {
        if ((error as { name?: string }).name === "AbortError") return;
        setHits([]);
        setMessage({ tone: "danger", text: "Arama şu an yapılamıyor. Biraz sonra tekrar dene." });
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function add(hit: SearchHit) {
    setAddingId(hit.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/lists/${listId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: hit.id }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setMessage({ tone: "danger", text: (data.error && ADD_ERRORS[data.error]) || "Eklenemedi. Tekrar dene." });
        return;
      }
      onAdded({ id: hit.id, slug: hit.slug, title: hit.title, coverUrl: hit.coverUrl, note: null });
      setMessage({ tone: "muted", text: `“${hit.title}” eklendi.` });
    } catch {
      setMessage({ tone: "danger", text: "Bağlantı kurulamadı. Tekrar dene." });
    } finally {
      setAddingId(null);
    }
  }

  return (
    <section
      aria-label="Listeye anime ekle"
      className="flex flex-col gap-2 rounded-surface bg-muted/25 p-3 ring-1 ring-foreground/8"
    >
      <label htmlFor="list-add-search" className="text-sm font-semibold">
        Listeye anime ekle
      </label>
      <input
        id="list-add-search"
        type="search"
        inputMode="search"
        autoComplete="off"
        placeholder="Anime adı yaz…"
        value={query}
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          if (next.trim().length < 2) {
            setHits([]);
            setSearching(false);
            setMessage(null);
          }
        }}
        className="h-11 w-full rounded-control bg-card px-3.5 text-base ring-1 ring-foreground/10 outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />

      {message ? (
        <p role={message.tone === "danger" ? "alert" : "status"} className={`text-sm ${message.tone === "danger" ? "text-destructive" : "text-muted-foreground"}`}>
          {message.text}
        </p>
      ) : null}

      {searching ? <p className="text-sm text-muted-foreground">Aranıyor…</p> : null}
      {!searching && query.trim().length >= 2 && hits.length === 0 && !message ? <p className="text-sm text-muted-foreground">Sonuç bulunamadı.</p> : null}

      {hits.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {hits.map((hit) => {
            const inList = existingIds.includes(hit.id);
            return (
              <li key={hit.id} className="flex items-center gap-3 rounded-control p-1 transition-colors hover:bg-muted/40">
                <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded-control bg-muted ring-1 ring-foreground/8">
                  {hit.coverUrl ? <Image src={hit.coverUrl} alt="" fill unoptimized sizes="40px" className="object-cover" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-sm font-semibold">{hit.title}</span>
                  {hit.seasonYear ? <span className="block text-xs text-muted-foreground">{hit.seasonYear}</span> : null}
                </span>
                <button
                  type="button"
                  disabled={inList || addingId === hit.id}
                  onClick={() => void add(hit)}
                  aria-label={inList ? `${hit.title} zaten listede` : `${hit.title} listeye ekle`}
                  className="flex h-11 shrink-0 items-center gap-1 rounded-control bg-card px-4 text-sm font-semibold ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  {inList ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
                  {inList ? "Listede" : addingId === hit.id ? "Ekleniyor…" : "Ekle"}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
