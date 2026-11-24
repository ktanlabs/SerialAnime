"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import { ArrowUpRight, ChevronUp, X } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { Sheet } from "@/components/ui/Sheet";
import type { AnimeCardData } from "@/lib/catalog/catalog";

/** Bu mesafeden yukarı çekilirse detay sayfası açılır. */
const OPEN_AT = -72;
/** Bu mesafeden aşağı çekilirse önizleme kapanır. */
const CLOSE_AT = 110;

interface AnimePreviewSheetProps {
  anime: AnimeCardData | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Afiş önizlemesi — alttan açılan küçük künye kartı.
 *
 * Buton yığını yok: afiş, başlık, künye satırları ve tek sessiz bağlantı.
 * Dokunmatikte yukarı çekmek detay sayfasını açar, aşağı çekmek kapatır.
 * Klavye için "Bölümler ve künye" bağlantısı ve kapat düğmesi yeterlidir.
 */
export function AnimePreviewSheet({ anime, open, onOpenChange }: AnimePreviewSheetProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const hintOpacity = useTransform(y, [OPEN_AT, -16], [1, 0.4]);

  useEffect(() => {
    if (open) y.set(0);
  }, [open, anime?.id, y]);

  if (!anime) return null;

  const format = labelOf(FORMAT_LABELS, anime.format);

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (!anime) return;
    if (info.offset.y < OPEN_AT || info.velocity.y < -650) {
      onOpenChange(false);
      router.push(`/anime/${anime.slug}`);
      return;
    }
    if (info.offset.y > CLOSE_AT || info.velocity.y > 800) onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Anime önizlemesi"
      hideTitle
      contentClassName="sheet-up inset-x-0 bottom-0 mx-auto flex w-full max-w-md flex-col px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-6"
    >
      <motion.div
        drag="y"
        dragListener={false}
        dragControls={dragControls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.55, bottom: 0.2 }}
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        style={{ y }}
        transition={{ duration: reduceMotion ? 0 : 0.2 }}
        className="overflow-hidden rounded-3xl bg-popover text-popover-foreground shadow-[0_-20px_60px_-30px_oklch(0_0_0_/_0.9)] ring-1 ring-foreground/10"
      >
        <div
          role="presentation"
          onPointerDown={(event) => dragControls.start(event)}
          className="flex cursor-grab touch-none select-none flex-col items-center gap-1 pb-1 pt-2.5 active:cursor-grabbing"
        >
          <span aria-hidden="true" className="h-1 w-9 rounded-full bg-foreground/20" />
          <motion.span
            style={{ opacity: hintOpacity }}
            className="flex items-center gap-1 text-[0.625rem] font-medium text-muted-foreground"
          >
            <ChevronUp className="size-3" aria-hidden="true" />
            Yukarı kaydır
          </motion.span>
        </div>

        <div
          className="touch-none px-4 pb-4"
          onPointerDown={(event) => dragControls.start(event)}
        >
          <div className="flex items-start gap-3">
            <div
              className="relative aspect-[2/3] w-[4.75rem] shrink-0 overflow-hidden rounded-lg bg-muted"
              style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
            >
              {anime.coverUrl ? (
                <Image
                  src={anime.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  draggable={false}
                  sizes="76px"
                  className="object-cover"
                />
              ) : null}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <h2 className="line-clamp-2 text-[1.05rem] font-bold leading-snug tracking-[-0.02em]">
                {anime.title}
              </h2>
              <p className="mt-1 truncate text-[0.75rem] text-muted-foreground">
                {[format, anime.seasonYear].filter(Boolean).join(" · ")}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Önizlemeyi kapat"
              className="press -mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <dl className="mt-3 grid grid-cols-3 divide-x divide-foreground/10 border-t border-foreground/10 pt-3">
            <div className="px-2 first:pl-0">
              <dt className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Bölüm</dt>
              <dd className="mt-0.5 text-[0.875rem] font-semibold tabular-nums">{anime.episodes ?? "—"}</dd>
            </div>
            <div className="px-2">
              <dt className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Sezon</dt>
              <dd className="mt-0.5 text-[0.875rem] font-semibold tabular-nums">{anime.seasonYear ?? "—"}</dd>
            </div>
            <div className="px-2">
              <dt className="text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Puan</dt>
              <dd className="mt-0.5 text-[0.875rem] font-semibold tabular-nums">
                {anime.averageScore ? (anime.averageScore / 20).toFixed(1) : "—"}
              </dd>
            </div>
          </dl>

          <Link
            href={`/anime/${anime.slug}`}
            className="mt-2 flex min-h-11 items-center justify-between text-[0.8125rem] font-semibold text-foreground"
          >
            Bölümler ve künye
            <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </motion.div>
    </Sheet>
  );
}
