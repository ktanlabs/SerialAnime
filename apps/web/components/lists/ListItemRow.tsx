"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Trash2, X } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/core/cn";

export interface EditableListItem {
  id: number; // animeId
  slug: string;
  title: string;
  coverUrl: string | null;
  note: string | null;
}

interface ListItemRowProps {
  item: EditableListItem;
  index: number;
  count: number;
  editable: boolean;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (animeId: number) => void;
  /** Masaüstünde sürükle-bırak (dokunmatikte ve klavyede yukarı/aşağı düğmeleri kullanılır). */
  dragging?: boolean;
  dropTarget?: boolean;
  onDragStart?: (index: number) => void;
  onDragEnter?: (index: number) => void;
  onDrop?: (index: number) => void;
  onDragEnd?: () => void;
}

/** Yeniden sıralama: yukarı/aşağı düğmeleri (ekran okuyucu ve dokunma dostu) + masaüstünde sürükle-bırak. */
export function ListItemRow({
  item,
  index,
  count,
  editable,
  onMove,
  onRemove,
  dragging = false,
  dropTarget = false,
  onDragStart,
  onDragEnter,
  onDrop,
  onDragEnd,
}: ListItemRowProps) {
  const [removing, setRemoving] = useState(false);

  // Onay bekleyen satır kendiliğinden eski hâline döner: yanlışlıkla açık kalan
  // bir silme onayı, dakikalar sonra yanlış dokunuşla silmeye dönüşmesin.
  useEffect(() => {
    if (!removing) return;
    const timer = setTimeout(() => setRemoving(false), 6000);
    return () => clearTimeout(timer);
  }, [removing]);

  return (
    <li
      draggable={editable}
      onDragStart={
        editable
          ? (event) => {
              // Firefox sürüklemeyi yalnızca veri taşınırken başlatır.
              event.dataTransfer.setData("text/plain", String(index));
              event.dataTransfer.effectAllowed = "move";
              onDragStart?.(index);
            }
          : undefined
      }
      onDragOver={editable ? (event) => event.preventDefault() : undefined}
      onDragEnter={editable ? () => onDragEnter?.(index) : undefined}
      onDrop={
        editable
          ? (event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              onDrop?.(index);
            }
          : undefined
      }
      onDragEnd={editable ? () => onDragEnd?.() : undefined}
      className={cn(
        "flex items-center gap-3 p-2 transition-colors",
        editable && "hover:bg-muted/40",
        dropTarget && "bg-primary/10",
        dragging && "opacity-50",
      )}
    >
      <Link
        href={`/anime/${item.slug}`}
        className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/8">
          {item.coverUrl ? (
            <Image src={item.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
          ) : null}
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 font-semibold group-hover:underline">{item.title}</span>
          {item.note ? (
            <span className="line-clamp-1 block text-sm text-muted-foreground">{item.note}</span>
          ) : null}
        </span>
      </Link>

      {editable ? (
        <div className="flex shrink-0 items-center gap-0.5">
          {removing ? (
            <div className="flex items-center gap-1 rounded-full bg-destructive/10 p-0.5" role="group" aria-label={`${item.title} listeden kaldırılsın mı?`}>
              <span className="pl-2 text-xs font-medium text-destructive" aria-hidden="true">
                Kaldır?
              </span>
              <IconButton label="Kaldırmayı onayla" onClick={() => onRemove(item.id)} className="text-destructive hover:bg-destructive/15">
                <Trash2 className="size-5" aria-hidden="true" />
              </IconButton>
              <IconButton label="Vazgeç" onClick={() => setRemoving(false)}>
                <X className="size-5" aria-hidden="true" />
              </IconButton>
            </div>
          ) : (
            <>
              <IconButton label="Yukarı taşı" disabled={index === 0} onClick={() => onMove(index, -1)}>
                <ChevronUp className="size-5" aria-hidden="true" />
              </IconButton>
              <IconButton label="Aşağı taşı" disabled={index === count - 1} onClick={() => onMove(index, 1)}>
                <ChevronDown className="size-5" aria-hidden="true" />
              </IconButton>
              <IconButton label="Listeden kaldır" onClick={() => setRemoving(true)}>
                <X className="size-5" aria-hidden="true" />
              </IconButton>
            </>
          )}
        </div>
      ) : null}
    </li>
  );
}
