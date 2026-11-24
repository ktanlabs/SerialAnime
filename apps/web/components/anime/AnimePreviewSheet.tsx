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
 * Afiş önizlemesi — alttan açılan küçük kart.
 *
 * Klavye ve fare için iki açık yol vardır: "Tüm detaylar" bağlantısı ve kapat
 * düğmesi. Dokunmatikte tutamak yukarı çekilince aynı detay sayfası açılır;
 * aşağı çekmek kapatır. Odak tuzağı, Esc, kaydırma kilidi ve odağın geri
 * dönüşü Radix Dialog'dan gelir. Hareket azaltma tercihinde sürükleme eşiği
 * aynı kalır, animasyon süresi sıfırlanır.
 */
export function AnimePreviewSheet({ anime, open, onOpenChange }: AnimePreviewSheetProps) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const dragControls = useDragControls();
  const y = useMotionValue(0);
  const hintOpacity = useTransform(y, [OPEN_AT, -16], [1, 0.35]);

  useEffect(() => {
    if (open) y.set(0);
  }, [open, anime?.id, y]);

  if (!anime) return null;

  const meta = [
    labelOf(FORMAT_LABELS, anime.format),
    anime.seasonYear ? String(anime.seasonYear) : null,
    anime.episodes ? `${anime.episodes} bölüm` : null,
  ].filter((part): part is string => Boolean(part));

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
      contentClassName="sheet-up inset-x-0 bottom-0 mx-auto flex w-full max-w-xl flex-col px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-0 sm:pb-6"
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
        className="overflow-hidden rounded-[1.75rem] bg-popover text-popover-foreground shadow-[0_-24px_70px_-28px_oklch(0_0_0_/_0.9)] ring-1 ring-foreground/12"
      >
        {/* Tutamak: sürükleme yalnızca buradan ve afişten başlar, düğmeler etkilenmez. */}
        <div
          role="presentation"
          onPointerDown={(event) => dragControls.start(event)}
          className="flex cursor-grab touch-none select-none flex-col items-center gap-1 pb-1 pt-2.5 active:cursor-grabbing"
        >
          <span aria-hidden="true" className="h-1 w-10 rounded-full bg-foreground/25" />
          <motion.span
            style={{ opacity: hintOpacity }}
            className="flex items-center gap-1 text-[0.6875rem] font-semibold text-muted-foreground"
          >
            <ChevronUp className="size-3.5" aria-hidden="true" />
            Yukarı kaydır: tüm detaylar
          </motion.span>
        </div>

        <div
          className="flex touch-none items-start gap-3.5 px-4 pb-4"
          onPointerDown={(event) => dragControls.start(event)}
        >
          <div
            className="relative aspect-[2/3] w-[5.5rem] shrink-0 overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10"
            style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
          >
            {anime.coverUrl ? (
              <Image
                src={anime.coverUrl}
                alt=""
                fill
                unoptimized
                draggable={false}
                sizes="88px"
                className="object-cover"
              />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-primary">Hızlı bakış</p>
            <h2 className="mt-1 text-[1.3rem] font-black leading-tight tracking-[-0.03em] text-balance">
              {anime.title}
            </h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8125rem] text-muted-foreground">
              {meta.map((part, index) => (
                <span key={part} className="inline-flex items-center gap-2">
                  {index === 0 ? null : <span className="size-0.5 rounded-full bg-current" aria-hidden="true" />}
                  {part}
                </span>
              ))}
              {anime.averageScore ? (
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  <Star className="size-3.5 fill-current text-mikan" aria-hidden="true" />
                  <span className="sr-only">AniList puanı: </span>
                  {(anime.averageScore / 20).toFixed(1)}
                </span>
              ) : null}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Önizlemeyi kapat"
            className="icon-button size-10 shrink-0"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-2 px-4 pb-4 sm:flex-row">
          <Link href={`/anime/${anime.slug}`} className="cta-primary flex-1">
            Tüm detaylar
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
          <button type="button" onClick={() => onOpenChange(false)} className="cta-secondary">
            Kapat
          </button>
        </div>
      </motion.div>
    </Sheet>
  );
}
