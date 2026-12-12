/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, Loader2, Plus, X } from "lucide-react";
import { LIST_NAME_MAX } from "@serialanime/shared";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";
import { cn } from "@/lib/core/cn";

interface AnimeCardQuickActionProps {
  animeId: number;
  title: string;
}

interface ListRow {
  id: number;
  name: string;
  itemCount: number;
  contains: boolean;
}

const ERROR_TEXT = "Kaydedilemedi, tekrar dene";
const GENERIC_ERROR = "Bir şeyler ters gitti. Tekrar dene.";

/**
 * Kart üzerindeki "kaydet" eylemi.
 *
 * Düğme doğrudan kaydetmez: listeye ekleme penceresini açar. Kullanıcı kendi
 * listesini seçer ya da tek dokunuşla "Daha Sonra İzle"ye ayırır. Varsayılan
 * izleme durumları yoktur.
 */
export function AnimeCardQuickAction({ animeId, title }: AnimeCardQuickActionProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLists(null);
    setError(null);
    fetch(`/api/lists?animeId=${animeId}`, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ lists: ListRow[] }>;
      })
      .then((data) => {
        if (alive) setLists(data.lists);
      })
      .catch(() => {
        if (alive) setLists([]);
      });
    fetch(`/api/library/${animeId}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((dto: { saved?: unknown } | null) => {
        if (alive && typeof dto?.saved === "boolean") setSaved(dto.saved);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [open, animeId]);

  async function patchLibrary(patch: { saved: boolean }) {
    setError(null);
    const response = await fetch(`/api/library/${animeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (!response) return setError(ERROR_TEXT);
    if (response.status === 401) {
      router.push("/giris");
      return;
    }
    if (!response.ok) return setError(ERROR_TEXT);
    setSaved(patch.saved);
    router.refresh();
  }

  async function toggleList(list: ListRow) {
    setError(null);
    const method = list.contains ? "DELETE" : "POST";
    const url = list.contains
      ? `/api/lists/${list.id}/items?animeId=${animeId}`
      : `/api/lists/${list.id}/items`;
    setLists((current) =>
      current?.map((item) =>
        item.id === list.id
          ? { ...item, contains: !item.contains, itemCount: Math.max(0, item.itemCount + (list.contains ? -1 : 1)) }
          : item,
      ) ?? current,
    );
    try {
      const response = await fetch(url, {
        method,
        headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
        body: method === "POST" ? JSON.stringify({ animeId }) : undefined,
      });
      if (response.status === 401) {
        router.push("/giris");
        return;
      }
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setLists((current) =>
        current?.map((item) => (item.id === list.id ? { ...item, contains: list.contains } : item)) ?? current,
      );
      setError(GENERIC_ERROR);
    }
  }

  async function createAndAdd() {
    const name = newName.trim();
    if (!name || creating) return;
    setCreating(true);
    setError(null);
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
      setLists((current) => [{ id: created.id, name: created.name, itemCount: 1, contains: true }, ...(current ?? [])]);
      setNewName("");
      router.refresh();
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setCreating(false);
    }
  }

  const inList = lists?.some((list) => list.contains) ?? false;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={inList || saved ? `${title} listesini düzenle` : `${title} listeye ekle`}
        title={inList || saved ? "Listede" : "Kaydet"}
        className={cn(
          "pointer-events-auto absolute right-1.5 top-1.5 z-10 grid size-8 place-items-center rounded-full sm:size-7",
          "bg-background/85 text-foreground shadow-sm backdrop-blur-sm",
          "transition-[opacity,background-color,color] duration-200",
          "hover:bg-background focus-visible:bg-background",
          "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
          (saved || inList) && "bg-primary text-primary-foreground hover:bg-primary sm:opacity-100",
        )}
      >
        {saved || inList ? <Check className="size-3" aria-hidden="true" /> : <Bookmark className="size-3" aria-hidden="true" />}
      </button>

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Listeye ekle"
        hideTitle
        contentClassName="sheet-popover inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-sheet border border-border bg-card text-foreground shadow-float sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[26rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-surface"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border py-2 pl-4 pr-2">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">Listeye ekle</h2>
            <p className="truncate text-xs text-muted-foreground">{title}</p>
          </div>
          <SheetClose asChild>
            <IconButton label="Kapat">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </SheetClose>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {error ? (
            <p role="alert" className="mb-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            aria-pressed={saved}
            onClick={() => void patchLibrary({ saved: !saved })}
            className={cn(
              "flex w-full items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-colors",
              saved ? "border-primary/35 bg-primary/8" : "border-border hover:bg-secondary/60",
            )}
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-item",
                saved ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
              )}
              aria-hidden="true"
            >
              <Bookmark className={cn("size-4", saved && "fill-current")} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9rem] font-semibold">Daha Sonra İzle</span>
              <span className="block text-[0.72rem] text-muted-foreground">Tek tıkla ayır, listelerden bağımsız</span>
            </span>
            {saved ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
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
              {creating ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
              Oluştur
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
