"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { ListPlus, Plus, X } from "lucide-react";
import { LIST_NAME_MAX } from "@serialanime/shared";
import { IconButton } from "@/components/ui/IconButton";
import { Sheet, SheetClose } from "@/components/ui/Sheet";

interface ListRow {
  id: number;
  name: string;
  itemCount: number;
  contains: boolean;
}

interface AddToListButtonProps {
  animeId: number;
  signedIn: boolean;
  /** `pill`: künye eylem satırındaki geniş cam kapsül. `icon`: yalnızca yuvarlak düğme. */
  variant?: "icon" | "pill";
}

const GENERIC_ERROR = "Bir şeyler ters gitti. Lütfen tekrar dene.";

/** Anime sayfasında "Listeye ekle": açılan sheet'te mevcut listeler + yeni liste oluşturma. */
export function AddToListButton({ animeId, signedIn, variant = "icon" }: AddToListButtonProps) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (!open || !signedIn) return;
    let alive = true;
    fetch(`/api/lists?animeId=${animeId}`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ lists: ListRow[] }>;
      })
      .then((data) => {
        if (!alive) return;
        setLists(data.lists);
        setError(null);
      })
      .catch(() => {
        if (alive) setError(GENERIC_ERROR);
      });
    return () => {
      alive = false;
    };
  }, [open, animeId, signedIn]);

  async function toggle(list: ListRow) {
    const method = list.contains ? "DELETE" : "POST";
    const url = list.contains ? `/api/lists/${list.id}/items?animeId=${animeId}` : `/api/lists/${list.id}/items`;
    setLists((current) =>
      current?.map((item) => (item.id === list.id ? { ...item, contains: !item.contains } : item)) ?? current,
    );
    try {
      const response = await fetch(url, {
        method,
        headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
        body: method === "POST" ? JSON.stringify({ animeId }) : undefined,
      });
      if (!response.ok) throw new Error();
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
      await fetch(`/api/lists/${created.id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId }),
      });
      setLists((current) => [{ id: created.id, name: created.name, itemCount: 1, contains: true }, ...(current ?? [])]);
      setNewName("");
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      {variant === "pill" ? (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={buttonVariants({ variant: "secondary", size: "default", className: "h-10 min-w-0 rounded-control px-4" })}
        >
          <ListPlus className="size-[1.05rem] shrink-0" aria-hidden="true" />
          <span className="truncate">Listem</span>
        </button>
      ) : (
        <IconButton label="Listeye ekle" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <ListPlus className="size-6" aria-hidden="true" />
        </IconButton>
      )}

      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Listeye ekle"
        contentClassName="sheet-up safe-bottom inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-md flex-col rounded-t-sheet bg-card text-foreground shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border py-2 pl-5 pr-2">
          <h2 className="text-lg font-semibold">Listeye ekle</h2>
          <SheetClose asChild>
            <IconButton label="Kapat">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </SheetClose>
        </div>

        {!signedIn ? (
          <div className="p-5">
            <p className="text-sm text-muted-foreground">Liste oluşturmak için giriş yapmalısın.</p>
            <Link
              href="/giris"
              className={buttonVariants({ variant: "default", size: "lg", className: "mt-4" })}
            >
              Giriş yap
            </Link>
          </div>
        ) : (
          <div className="overflow-y-auto p-4">
            {error ? (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {error}
              </p>
            ) : null}

            {lists === null ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted" role="status" aria-label="Listeler yükleniyor" />
            ) : (
              <ul className="flex flex-col gap-1">
                {lists.map((list) => (
                  <li key={list.id}>
                    <label className="flex min-h-12 items-center gap-3 rounded-xl px-2">
                      <input
                        type="checkbox"
                        checked={list.contains}
                        onChange={() => void toggle(list)}
                        className="size-6 accent-[var(--accent)]"
                      />
                      <span className="flex-1">
                        <span className="block font-medium">{list.name}</span>
                        <span className="block text-xs text-muted-foreground">{list.itemCount} anime</span>
                      </span>
                    </label>
                  </li>
                ))}
                {lists.length === 0 ? <p className="px-2 py-2 text-sm text-muted-foreground">Henüz listen yok.</p> : null}
              </ul>
            )}

            <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
              <input
                type="text"
                value={newName}
                onChange={(event) => setNewName(event.target.value.slice(0, LIST_NAME_MAX))}
                placeholder="Yeni liste adı"
                className="h-11 flex-1 rounded-lg border border-border bg-card px-4 text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
              />
              <button
                type="button"
                onClick={() => void createAndAdd()}
                disabled={newName.trim().length === 0 || creating}
                aria-label="Yeni liste oluştur ve ekle"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
              >
                <Plus className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
