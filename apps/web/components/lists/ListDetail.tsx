"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, ListVideo } from "lucide-react";
import { moveItem } from "@serialanime/shared";
import { ListAddAnime } from "@/components/lists/ListAddAnime";
import { ListExportButton } from "@/components/lists/ListExportButton";
import { EditableListItem, ListItemRow } from "@/components/lists/ListItemRow";
import { Callout, EmptyState } from "@/components/ui/kit";

interface ListDetailProps {
  listId: number;
  name: string;
  description: string | null;
  /** Liste sayfasının yolu: dışa aktarılan dosyadaki kaynak bağlantısı. */
  path: string;
  editable: boolean;
  initialItems: EditableListItem[];
}

const CATALOG_LINK =
  "press inline-flex h-9 items-center rounded-control bg-primary px-3.5 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

/** Liste öğeleri: sahibiyse yeniden sıralanabilir ve kaldırılabilir (iyimser günceller, hata olursa geri alır). */
export function ListDetail({ listId, name, description, path, editable, initialItems }: ListDetailProps) {
  const [items, setItems] = useState(initialItems);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function persistOrder(next: EditableListItem[]) {
    try {
      const response = await fetch(`/api/lists/${listId}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: next.map((item) => item.id) }),
      });
      if (!response.ok) throw new Error();
    } catch {
      setItems(initialItems);
      setError("Sıralama kaydedilemedi. Sayfayı yenileyip tekrar dene.");
    }
  }

  function handleDrop(target: number) {
    const from = dragIndex;
    setDragIndex(null);
    setOverIndex(null);
    if (from === null || from === target) return;
    setError(null);
    const next = moveItem(items, from, target);
    setItems(next);
    void persistOrder(next);
  }

  function handleMove(index: number, direction: -1 | 1) {
    setError(null);
    const next = moveItem(items, index, index + direction);
    setItems(next);
    void persistOrder(next);
  }

  function handleNoteChange(animeId: number, note: string | null) {
    setItems((current) => current.map((item) => (item.id === animeId ? { ...item, note } : item)));
  }

  async function handleRemove(animeId: number) {
    setError(null);
    const previous = items;
    setItems((current) => current.filter((item) => item.id !== animeId));
    try {
      const response = await fetch(`/api/lists/${listId}/items?animeId=${animeId}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
    } catch {
      setItems(previous);
      setError("Kaldırılamadı. Tekrar dene.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {editable ? (
        <ListAddAnime
          listId={listId}
          existingIds={items.map((item) => item.id)}
          onAdded={(item) => setItems((current) => [...current, item])}
        />
      ) : null}

      {items.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {editable ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sıralamayı sürükleyerek ya da oklarla değiştir.
            </p>
          ) : (
            <span />
          )}
          <ListExportButton name={name} description={description} path={path} items={items} />
        </div>
      ) : null}

      {error ? (
        <Callout tone="danger" icon={AlertCircle}>
          {error}
        </Callout>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Bu liste henüz boş"
          description={
            editable
              ? "Yukarıdaki arama alanına bir anime adı yaz; sonuçtan tek dokunuşla ekle."
              : "Liste sahibi bu listeye henüz anime eklemedi."
          }
          action={
            editable ? (
              <button
                type="button"
                onClick={() => document.getElementById("list-add-search")?.focus()}
                className={CATALOG_LINK}
              >
                Anime ara
              </button>
            ) : (
              <Link href="/anime" className={CATALOG_LINK}>
                Kataloğa göz at
              </Link>
            )
          }
        />
      ) : (
        <ul className="divide-y divide-border/60 overflow-hidden rounded-surface bg-muted/20 ring-1 ring-foreground/8">
          {items.map((item, index) => (
            <ListItemRow
              key={item.id}
              listId={listId}
              item={item}
              index={index}
              count={items.length}
              editable={editable}
              onMove={handleMove}
              onRemove={(animeId) => void handleRemove(animeId)}
              onNoteChange={handleNoteChange}
              dragging={dragIndex === index}
              dropTarget={dragIndex !== null && overIndex === index && dragIndex !== index}
              onDragStart={setDragIndex}
              onDragEnter={setOverIndex}
              onDrop={handleDrop}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
