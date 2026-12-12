/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bookmark, Check, Heart, ListPlus, Plus, X } from "lucide-react";
import {
  EMPTY_LIBRARY_ENTRY,
  LIST_NAME_MAX,
  type LibraryEntryDto,
} from "@serialanime/shared";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

interface AnimeActionsProps {
  animeId: number;
  /** Oturum yoksa null. */
  initialEntry: LibraryEntryDto | null;
  community: { ratingAverage: number | null; ratingCount: number; likeCount: number; saveCount: number };
  /** `inline`: kart çerçevesi yok, düğmeler üstteki izleme satırına girer. */
  inline?: boolean;
}

type Patch = Partial<{
  liked: boolean;
  saved: boolean;
}>;

interface ListRow {
  id: number;
  name: string;
  itemCount: number;
  contains: boolean;
}

const ERROR_TEXT = "Kaydedilemedi. Bağlantını kontrol edip tekrar dene.";
const GENERIC_ERROR = "Bir şeyler ters gitti. Lütfen tekrar dene.";

/**
 * Beğeni ve listeye ekleme. Varsayılan izleme durumları yoktur: kullanıcı yalnızca
 * kendi oluşturduğu listelere ekler. "Daha Sonra İzle" tek sabit kolaylıktır.
 * Değişiklikler anında arayüze yansır; hata olursa önceki hale döner.
 */
export function AnimeActions({ animeId, initialEntry, community, inline = false }: AnimeActionsProps) {
  const base = initialEntry ?? EMPTY_LIBRARY_ENTRY;
  const [entry, setEntry] = useState<LibraryEntryDto>(base);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const latest = useRef<LibraryEntryDto>(base);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const inflight = useRef(0);

  const commit = useCallback((next: LibraryEntryDto) => {
    latest.current = next;
    setEntry(next);
  }, []);

  const save = useCallback(
    (patch: Patch) => {
      setError(null);
      const previous = latest.current;
      commit({ ...previous, ...patch });
      inflight.current += 1;

      queue.current = queue.current.then(async () => {
        try {
          const response = await fetch(`/api/library/${animeId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          });
          if (!response.ok) throw new Error(String(response.status));
          const dto = (await response.json()) as LibraryEntryDto;
          inflight.current -= 1;
          if (inflight.current === 0) commit(dto);
        } catch {
          inflight.current -= 1;
          commit(previous);
          setError(ERROR_TEXT);
        }
      });
    },
    [animeId, commit],
  );

  // Panel açılınca kullanıcının listeleri ve bu anime hangilerinde, tek istekle gelir.
  useEffect(() => {
    if (!sheetOpen || !initialEntry) return;
    let alive = true;
    setLists(null);
    setListError(null);
    fetch(`/api/lists?animeId=${animeId}`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ lists: ListRow[] }>;
      })
      .then((data) => {
        if (alive) setLists(data.lists);
      })
      .catch(() => {
        if (alive) setListError(GENERIC_ERROR);
      });
    return () => {
      alive = false;
    };
  }, [sheetOpen, animeId, initialEntry]);

  async function toggleList(list: ListRow) {
    const method = list.contains ? "DELETE" : "POST";
    const url = list.contains
      ? `/api/lists/${list.id}/items?animeId=${animeId}`
      : `/api/lists/${list.id}/items`;
    setLists((current) =>
      current?.map((item) => (item.id === list.id ? { ...item, contains: !item.contains } : item)) ?? current,
    );
    setListError(null);
    try {
      const response = await fetch(url, {
        method,
        headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
        body: method === "POST" ? JSON.stringify({ animeId }) : undefined,
      });
      if (!response.ok) throw new Error();
      setLists((current) =>
        current?.map((item) =>
          item.id === list.id
            ? { ...item, itemCount: Math.max(0, item.itemCount + (list.contains ? -1 : 1)) }
            : item,
        ) ?? current,
      );
    } catch {
      setLists((current) =>
        current?.map((item) => (item.id === list.id ? { ...item, contains: list.contains } : item)) ?? current,
      );
      setListError(GENERIC_ERROR);
    }
  }

  async function createAndAdd() {
    const name = newName.trim();
    if (!name || creating) return;
    setCreating(true);
    setListError(null);
    try {
      const response = await fetch("/api/lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error();
      const created = (await response.json()) as { id: number; name: string };
      const added = await fetch(`/api/lists/${created.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId }),
      });
      if (!added.ok) throw new Error();
      setLists((current) => [
        { id: created.id, name: created.name, itemCount: 1, contains: true },
        ...(current ?? []),
      ]);
      setNewName("");
    } catch {
      setListError(GENERIC_ERROR);
    } finally {
      setCreating(false);
    }
  }

  if (initialEntry === null) {
    if (inline) {
      return (
        <Link
          href="/giris"
          className={cn(buttonVariants({ variant: "secondary", size: "default" }), "h-10 shrink-0 px-3 text-[0.8125rem]")}
        >
          Giriş
        </Link>
      );
    }
    return (
      <section aria-label="Puan ve liste" className="mt-3 flex flex-col gap-3 border-y border-border py-3.5 sm:py-4">
        <h2 className="text-[0.95rem] font-bold">Listene ekle, beğen</h2>
        <p className="mt-1 text-sm text-muted-foreground">Bunun için giriş yapman gerekiyor.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/giris"
            className={buttonVariants({ variant: "default", size: "lg", className: "flex-1" })}
          >
            Giriş yap
          </Link>
          <Link
            href="/kayit"
            className={buttonVariants({ variant: "secondary", size: "lg", className: "flex-1" })}
          >
            Kayıt ol
          </Link>
        </div>
      </section>
    );
  }

  const likeCount = community.likeCount + Number(entry.liked) - Number(base.liked);
  const inAnyList = lists?.some((list) => list.contains) ?? false;

  return (
    <section
      aria-label="Liste ve beğeni"
      className={cn(
        inline
          ? "flex shrink-0 items-center gap-1.5"
          : "mt-4 flex flex-col gap-3 rounded-surface border bg-card p-4 shadow-surface sm:p-5",
      )}
    >
      <div className={cn("flex flex-nowrap items-center gap-2", inline && "shrink-0 gap-1.5")}>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className={cn(
            buttonVariants({
              variant: inAnyList || entry.saved ? "default" : "secondary",
              size: "default",
              className: inline ? "h-10 shrink-0 gap-1.5 px-3 text-[0.8125rem]" : "h-10 min-w-0 flex-1",
            }),
          )}
        >
          {inAnyList || entry.saved ? (
            <Check className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <ListPlus className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span className={inline ? "hidden sm:inline" : "truncate"}>
            {inAnyList ? "Listede" : inline ? "Liste" : "Listeye ekle"}
          </span>
        </button>

        <button
          type="button"
          aria-pressed={entry.liked}
          aria-label={entry.liked ? "Beğeniyi kaldır" : "Beğen"}
          onClick={() => save({ liked: !entry.liked })}
          className={cn(
            "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control px-3 text-sm font-bold tabular-nums transition-colors",
            entry.liked
              ? "bg-sakura/15 text-sakura ring-1 ring-sakura/25"
              : buttonVariants({ variant: "secondary", size: "default", className: "text-muted-foreground hover:text-foreground" }),
          )}
        >
          <Heart className={cn("size-4", entry.liked && "fill-current")} aria-hidden="true" />
          {Math.max(likeCount, 0)}
          <span className="sr-only">beğeni</span>
        </button>
      </div>

      {error ? (
        <p role="alert" className={inline ? "sr-only" : "mt-1 text-sm text-destructive"}>
          {error}
        </p>
      ) : null}

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Listeye ekle"
        hideTitle
        contentClassName="sheet-up safe-bottom inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-sheet bg-card text-foreground shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border py-2 pl-5 pr-2">
          <h2 className="text-base font-semibold">Listeye ekle</h2>
          <SheetClose asChild>
            <IconButton label="Kapat">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </SheetClose>
        </div>

        <div className="overflow-y-auto p-3.5">
          {listError ? (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {listError}
            </p>
          ) : null}

          <button
            type="button"
            aria-pressed={entry.saved}
            onClick={() => save({ saved: !entry.saved })}
            className={cn(
              "flex w-full items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-colors",
              entry.saved ? "border-primary/35 bg-primary/8" : "border-border hover:bg-secondary/60",
            )}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-item",
                entry.saved ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
              aria-hidden="true"
            >
              <Bookmark className={cn("size-4", entry.saved && "fill-current")} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9rem] font-semibold">Daha Sonra İzle</span>
              <span className="block text-[0.72rem] text-muted-foreground">Tek tıkla ayır, listelerden bağımsız</span>
            </span>
            {entry.saved ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
          </button>

          <p className="px-1 pb-1 pt-4 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Listelerin
          </p>

          {lists === null ? (
            <div className="h-16 animate-pulse rounded-control bg-muted" role="status" aria-label="Listeler yükleniyor" />
          ) : lists.length === 0 ? (
            <p className="rounded-control bg-secondary/60 px-3 py-2.5 text-[0.8rem] leading-relaxed text-muted-foreground">
              Henüz listen yok. Aşağıda ad vererek ilk listeni oluştur; bu anime hemen eklensin.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {lists.map((list) => (
                <li key={list.id}>
                  <button
                    type="button"
                    aria-pressed={list.contains}
                    onClick={() => void toggleList(list)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-colors",
                      list.contains ? "border-primary/35 bg-primary/8" : "border-transparent hover:bg-secondary/60",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-item border",
                        list.contains ? "border-primary bg-primary text-primary-foreground" : "border-border",
                      )}
                      aria-hidden="true"
                    >
                      {list.contains ? <Check className="size-3" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.875rem] font-medium">{list.name}</span>
                      <span className="block text-[0.7rem] text-muted-foreground">{list.itemCount} anime</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 flex items-center gap-2 border-t border-border pt-3.5">
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value.slice(0, LIST_NAME_MAX))}
              placeholder="Yeni liste adı"
              maxLength={LIST_NAME_MAX}
              className="field h-10 min-w-0 flex-1 px-3 text-base outline-none focus-visible:border-ring"
            />
            <button
              type="button"
              onClick={() => void createAndAdd()}
              disabled={newName.trim().length === 0 || creating}
              aria-label="Yeni liste oluştur ve ekle"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-control bg-primary px-3 text-[0.8125rem] font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Plus className="size-4" aria-hidden="true" />
              Oluştur
            </button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
