"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { motion, useDragControls, useMotionValue, useReducedMotion, type PanInfo } from "motion/react";
import { ArrowUpRight, ChevronUp, Star, X } from "lucide-react";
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
 * Tek künye düzeni: afiş, başlık ve bir satırda puan / biçim / sezon / bölüm.
 * Her bilgi yalnızca bir kez yazılır. Buton yok; yukarı çekmek detay sayfasını
 * açar, aşağı çekmek kapatır. Klavye için "Bölümler ve künye" bağlantısı ve
 * kapat düğmesi yeterlidir.
 */
export function AnimePreviewSheet({ anime, open, onOpenChange }: AnimePreviewSheetProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();
  const y = useMotionValue(0);

  useEffect(() => {
    if (open) y.set(0);
  }, [open, anime?.id, y]);

  if (!anime) return null;

  const format = labelOf(FORMAT_LABELS, anime.format);
  const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
  const detail = [format, anime.seasonYear, anime.episodes ? `${anime.episodes} bölüm` : null].filter(
    (part): part is string => Boolean(part),
  );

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
        {/* Tutamak: jestin başladığı yer. Keşfedilebilirlik için ipucu hep görünür. */}
        <div
          role="presentation"
          onPointerDown={(event) => dragControls.start(event)}
          className="flex cursor-grab touch-none select-none flex-col items-center gap-0.5 pb-1.5 pt-2.5 active:cursor-grabbing"
        >
          <span aria-hidden="true" className="h-1 w-10 rounded-full bg-foreground/20" />
          <span className="flex items-center gap-1 text-[0.6875rem] font-medium tracking-[0.01em] text-muted-foreground">
            <motion.span
              aria-hidden="true"
              animate={reduceMotion ? undefined : { y: [0, -2, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            >
              <ChevronUp className="size-3.5" />
            </motion.span>
            Detay için yukarı kaydır
          </span>
        </div>

        <div className="touch-none px-4 pb-3" onPointerDown={(event) => dragControls.start(event)}>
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

          <p className="mt-2.5 flex items-center gap-2 border-t border-foreground/10 pt-2.5 text-[0.8125rem] leading-normal">
            {score ? (
              <span className="inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums text-foreground">
                <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                <span className="sr-only">AniList puanı: </span>
                {score}
              </span>
            ) : null}
            {detail.length > 0 ? (
              <span className="truncate text-muted-foreground">
                {score ? <span aria-hidden="true"> · </span> : null}
                {detail.join(" · ")}
              </span>
            ) : null}
          </p>

          <Link
            href={`/anime/${anime.slug}`}
            className="mt-1.5 flex min-h-11 items-center justify-between text-[0.8125rem] font-semibold text-foreground"
          >
            Bölümler ve künye
            <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </motion.div>
    </Sheet>
  );
}
