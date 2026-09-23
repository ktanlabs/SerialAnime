"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";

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
}

/** Basit, erişilebilir yeniden sıralama: sürükleme yerine yukarı/aşağı düğmeleri (ekran okuyucu ve dokunma dostu). */
export function ListItemRow({ item, index, count, editable, onMove, onRemove }: ListItemRowProps) {
  const [removing, setRemoving] = useState(false);

  return (
    <li className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2 pr-2">
      <Link href={`/anime/${item.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
        <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-2">
          {item.coverUrl ? <Image src={item.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" /> : null}
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 font-semibold">{item.title}</span>
          {item.note ? <span className="line-clamp-1 block text-sm text-muted">{item.note}</span> : null}
        </span>
      </Link>

      {editable ? (
        <div className="flex shrink-0 items-center">
          <IconButton label="Yukarı taşı" disabled={index === 0} onClick={() => onMove(index, -1)}>
            <ChevronUp className="size-5" aria-hidden="true" />
          </IconButton>
          <IconButton label="Aşağı taşı" disabled={index === count - 1} onClick={() => onMove(index, 1)}>
            <ChevronDown className="size-5" aria-hidden="true" />
          </IconButton>
          {removing ? (
            <IconButton label="Kaldırmayı onayla" onClick={() => onRemove(item.id)} className="text-danger">
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          ) : (
            <IconButton label="Listeden kaldır" onClick={() => setRemoving(true)}>
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          )}
        </div>
      ) : null}
    </li>
  );
}
