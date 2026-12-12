"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ChevronUp, PenLine, Trash2, X } from "lucide-react";
import { LIST_NOTE_MAX } from "@serialanime/shared";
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
  listId: number;
  item: EditableListItem;
  index: number;
  count: number;
  editable: boolean;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (animeId: number) => void;
  /** Not kaydedildiğinde üst bileşenin listesini günceller. */
  onNoteChange?: (animeId: number, note: string | null) => void;
  /** Masaüstünde sürükle-bırak (dokunmatikte ve klavyede yukarı/aşağı düğmeleri kullanılır). */
  dragging?: boolean;
  dropTarget?: boolean;
  onDragStart?: (index: number) => void;
  onDragEnter?: (index: number) => void;
  onDrop?: (index: number) => void;
  onDragEnd?: () => void;
}

const NOTE_FIELD =
  "w-full resize-none rounded-control border border-foreground/12 bg-foreground/5 px-3 py-2 text-sm leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus:border-primary";

/** Yeniden sıralama: yukarı/aşağı düğmeleri (ekran okuyucu ve dokunma dostu) + masaüstünde sürükle-bırak. */
export function ListItemRow({
  listId,
  item,
  index,
  count,
  editable,
  onMove,
  onRemove,
  onNoteChange,
  dragging = false,
  dropTarget = false,
  onDragStart,
  onDragEnter,
  onDrop,
  onDragEnd,
}: ListItemRowProps) {
  const [removing, setRemoving] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [draft, setDraft] = useState(item.note ?? "");
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  // Onay bekleyen satır kendiliğinden eski hâline döner: yanlışlıkla açık kalan
  // bir silme onayı, dakikalar sonra yanlış dokunuşla silmeye dönüşmesin.
  useEffect(() => {
    if (!removing) return;
    const timer = setTimeout(() => setRemoving(false), 6000);
    return () => clearTimeout(timer);
  }, [removing]);

  function openNote() {
    setDraft(item.note ?? "");
    setNoteError(null);
    setNoteOpen(true);
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingNote) return;

    const value = draft.trim();
    setSavingNote(true);
    setNoteError(null);
    try {
      const response = await fetch(`/api/lists/${listId}/items`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId: item.id, note: value }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setNoteError(
          data.error === "note_too_long"
            ? `Not en fazla ${LIST_NOTE_MAX} karakter olabilir.`
            : data.error === "not_found"
              ? "Bu anime artık listede değil. Sayfayı yenile."
              : "Not kaydedilemedi. Tekrar dene.",
        );
        return;
      }
      onNoteChange?.(item.id, value.length > 0 ? value : null);
      setNoteOpen(false);
    } catch {
      setNoteError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSavingNote(false);
    }
  }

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
        "transition-colors",
        editable && "hover:bg-muted/40",
        dropTarget && "bg-primary/10",
        dragging && "opacity-50",
      )}
    >
      <div className="flex items-center gap-3 p-2">
        <Link
          href={`/anime/${item.slug}`}
          className="group flex min-w-0 flex-1 items-center gap-3 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-control bg-muted ring-1 ring-foreground/8">
            {item.coverUrl ? (
              <Image src={item.coverUrl} alt="" fill unoptimized sizes="44px" className="object-cover" />
            ) : null}
          </span>
          <span className="min-w-0">
            <span className="line-clamp-2 font-semibold group-hover:underline">{item.title}</span>
          </span>
        </Link>

        {editable ? (
          <div className="flex shrink-0 items-center gap-0.5">
            {removing ? (
              <div
                className="flex items-center gap-1 rounded-full bg-destructive/10 p-0.5"
                role="group"
                aria-label={`${item.title} listeden kaldırılsın mı?`}
              >
                <span className="pl-2 text-xs font-medium text-destructive" aria-hidden="true">
                  Kaldır?
                </span>
                <IconButton
                  label="Kaldırmayı onayla"
                  onClick={() => onRemove(item.id)}
                  className="text-destructive hover:bg-destructive/15"
                >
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
      </div>

      {noteOpen ? (
        <form onSubmit={saveNote} className="flex flex-col gap-2 px-2 pb-2 pl-2 sm:pl-[3.75rem]">
          <label htmlFor={`list-note-${item.id}`} className="sr-only">
            {item.title} için not
          </label>
          <textarea
            id={`list-note-${item.id}`}
            value={draft}
            rows={2}
            maxLength={LIST_NOTE_MAX}
            autoFocus
            placeholder="Bu animeyi neden ekledin? (isteğe bağlı)"
            onChange={(event) => {
              setDraft(event.target.value);
              setNoteError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setNoteOpen(false);
              }
            }}
            className={cn(NOTE_FIELD, "min-h-16")}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">
              {Array.from(draft).length}/{LIST_NOTE_MAX}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNoteOpen(false)}
                className="press h-9 rounded-control px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingNote}
                className="press h-9 rounded-control bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {savingNote ? "Kaydediliyor…" : "Notu kaydet"}
              </button>
            </div>
          </div>
          {noteError ? (
            <p role="alert" className="text-xs text-destructive">
              {noteError}
            </p>
          ) : null}
        </form>
      ) : item.note || editable ? (
        <div className="flex items-start gap-2 px-2 pb-2 sm:pl-[3.75rem]">
          <p
            className={cn(
              "min-w-0 flex-1 text-sm leading-snug",
              item.note ? "line-clamp-2 text-muted-foreground" : "text-muted-foreground/70",
            )}
          >
            {item.note ?? "Not yok — bu animeyi neden eklediğini yaz."}
          </p>
          {editable ? (
            <button
              type="button"
              onClick={openNote}
              className="press -my-1 flex h-9 shrink-0 items-center gap-1.5 rounded-control px-3 text-xs font-semibold text-muted-foreground ring-1 ring-foreground/10 transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <PenLine className="size-3.5" aria-hidden="true" />
              {item.note ? "Düzenle" : "Not ekle"}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
