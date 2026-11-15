"use client";

import { useState } from "react";
import { moveItem } from "@serialanime/shared";
import { ListAddAnime } from "@/components/lists/ListAddAnime";
import { EditableListItem, ListItemRow } from "@/components/lists/ListItemRow";

interface ListDetailProps {
  listId: number;
  editable: boolean;
  initialItems: EditableListItem[];
}

/** Liste öğeleri: sahibiyse yeniden sıralanabilir ve kaldırılabilir (iyimser günceller, hata olursa geri alır). */
export function ListDetail({ listId, editable, initialItems }: ListDetailProps) {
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
        <ListAddAnime listId={listId} existingIds={items.map((item) => item.id)} onAdded={(item) => setItems((current) => [...current, item])} />
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="rounded-card border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">Bu liste henüz boş.</p>
      ) : null}
      <ul className="flex flex-col gap-2">
        {items.map((item, index) => (
          <ListItemRow
            key={item.id}
            item={item}
            index={index}
            count={items.length}
            editable={editable}
            onMove={handleMove}
            onRemove={(animeId) => void handleRemove(animeId)}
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
    </div>
  );
}
