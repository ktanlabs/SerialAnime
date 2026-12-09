"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { motion, useDragControls, useMotionValue, useReducedMotion, type PanInfo } from "motion/react";
import { ChevronUp, Play, X } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import { Sheet } from "@/components/ui/Sheet";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";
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
 * Afiş önizlemesi — alttan açılan künye kartı.
 *
 * Yayın uygulaması dili: kartın tepesinde afişin bulanık ışığı, solda yuvarlak
 * afiş, sağda başlık ve tek satır künye, altında üç satır özet ve iki kapsül
 * eylem. Jest korunur: yukarı çekmek detay sayfasını açar, aşağı çekmek kapatır.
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
  const score = anime.averageScore ? (anime.averageScore / 10).toFixed(1) : null;
  const meta = [anime.seasonYear, anime.episodes ? `${anime.episodes} bölüm` : null, format].filter(
    (part): part is string => Boolean(part),
  );
  const synopsis = (anime.synopsisTr ?? anime.synopsis)?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim() || null;
  const backdrop = anime.coverUrl;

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
        className="relative overflow-hidden rounded-[1.75rem] bg-popover text-popover-foreground shadow-[0_-24px_70px_-32px_oklch(0_0_0_/_0.95)] ring-1 ring-foreground/10"
      >
        {/* Kartın ışığı: aynı afiş, bulanık; yalnızca üst yarıda kalır. */}
        {backdrop ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden">
            <Image src={backdrop} alt="" fill unoptimized sizes="28rem" className="screen-ambient object-cover object-[center_18%]" />
            <span className="absolute inset-0 bg-[linear-gradient(to_bottom,oklch(0.1_0.01_300/0.35)_0%,var(--popover)_92%)]" />
          </div>
        ) : null}

        <div
          role="presentation"
          onPointerDown={(event) => dragControls.start(event)}
          className="relative flex cursor-grab touch-none select-none justify-center pt-2.5 active:cursor-grabbing"
        >
          <span aria-hidden="true" className="h-1 w-9 rounded-full bg-foreground/25" />
        </div>

        <div className="relative px-4 pb-3 pt-2">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Önizlemeyi kapat"
              className="press -mr-1 grid size-9 place-items-center rounded-full border border-foreground/12 bg-foreground/5 text-foreground/70"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div
            className="mt-1 flex items-start gap-3 touch-none"
            onPointerDown={(event) => dragControls.start(event)}
          >
            <div
              className="relative aspect-[2/3] w-[4.5rem] shrink-0 overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10 shadow-[0_12px_28px_-18px_oklch(0_0_0_/_0.9)]"
              style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
            >
              {anime.coverUrl ? (
                <Image
                  src={anime.coverUrl}
                  alt=""
                  fill
                  unoptimized
                  draggable={false}
                  sizes="72px"
                  className="object-cover"
                />
              ) : null}
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <h2 className="line-clamp-2 text-[0.9375rem] font-bold leading-snug tracking-[-0.02em]">{anime.title}</h2>

              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.6875rem] font-medium text-foreground/60">
                {meta.map((part, index) => (
                  <span key={part} className="inline-flex items-center gap-1.5">
                    {index > 0 ? <span aria-hidden="true" className="size-[3px] rounded-full bg-foreground/30" /> : null}
                    {part}
                  </span>
                ))}
              </p>

              {score ? (
                <span className="mt-2 inline-flex items-center gap-1.5">
                  <span className="score-source bg-imdb">AniList</span>
                  <span className="text-[0.8125rem] font-bold tabular-nums">{score}</span>
                  <span className="text-[0.625rem] font-medium text-foreground/45">/ 10</span>
                </span>
              ) : null}
            </div>
          </div>

          {synopsis ? (
            <p className="mt-3 line-clamp-3 text-[0.75rem] leading-[1.6] text-foreground/70 text-pretty">{synopsis}</p>
          ) : null}

          <div className="mt-3.5 flex items-stretch gap-2">
            <Link
              href={`/anime/${anime.slug}/bolum/1`}
              className={cn(buttonVariants({ size: "default" }), "h-11 min-w-0 flex-1 px-4 text-[0.8125rem]")}
            >
              <Play className="size-3.5 shrink-0 fill-current" aria-hidden="true" />
              İzle
            </Link>
            <Link
              href={`/anime/${anime.slug}`}
              className={cn(buttonVariants({ variant: "secondary", size: "default" }), "h-11 min-w-0 flex-1 px-4 text-[0.8125rem]")}
            >
              Detaylar
            </Link>
          </div>

          <p className="mt-2 flex items-center justify-center gap-1 text-[0.625rem] font-medium text-foreground/45">
            <motion.span
              aria-hidden="true"
              animate={reduceMotion ? undefined : { y: [0, -2, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            >
              <ChevronUp className="size-3" />
            </motion.span>
            Detay için yukarı kaydır
          </p>
        </div>
      </motion.div>
    </Sheet>
  );
}
