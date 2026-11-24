"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Dices, Play, Star } from "lucide-react";
import { FORMAT_LABELS, labelOf } from "@serialanime/shared";
import type { AnimeCardData } from "@/lib/catalog/catalog";

/**
 * "Bu akşam ne izlesem?" — kararsızlık için tek dokunuş.
 *
 * Veri uydurulmaz: ana sayfadaki en yüksek puanlı yapımlardan rastgele biri seçilir.
 * İlk açılışta hiçbir şey seçili değildir; kullanıcı düğmeye basınca öneri gelir ve
 * doğrudan afişe, oynat düğmesine ve tür etiketlerine dönüşür.
 */
export function TonightPicker({ items }: { items: AnimeCardData[] }) {
  const pool = useMemo(() => items.filter((item) => Boolean(item.coverUrl)).slice(0, 24), [items]);
  const [pick, setPick] = useState<AnimeCardData | null>(null);

  if (pool.length === 0) return null;

  function roll() {
    // Aynı öneriyi arka arkaya vermemek için mevcut seçim dışlanır.
    const candidates = pool.length > 1 ? pool.filter((item) => item.id !== pick?.id) : pool;
    setPick(candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0] ?? null);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/8">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(80% 120% at 88% -10%, oklch(var(--accent-l) var(--accent-c) var(--accent-h) / 0.18), transparent 60%)",
        }}
      />

      <div className="relative flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
        {pick ? (
          <Link
            href={`/anime/${pick.slug}`}
            className="press flex min-w-0 flex-1 items-center gap-3.5"
            aria-label={`${pick.title} sayfasını aç`}
          >
            <span
              className="relative block h-[7.5rem] w-[5.2rem] shrink-0 overflow-hidden rounded-xl bg-muted"
              style={pick.coverColor ? { backgroundColor: pick.coverColor } : undefined}
            >
              {pick.coverUrl ? (
                <Image src={pick.coverUrl} alt="" fill unoptimized sizes="84px" className="object-cover" />
              ) : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-primary">
                Bu akşam için
              </span>
              <span className="mt-1 block line-clamp-2 text-lg font-semibold leading-snug tracking-[-0.02em]">
                {pick.title}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                {pick.averageScore ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                    <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                    {(pick.averageScore / 20).toFixed(1)}
                  </span>
                ) : null}
                {[labelOf(FORMAT_LABELS, pick.format), pick.seasonYear ? String(pick.seasonYear) : null]
                  .filter(Boolean)
                  .join(" · ")}
                {pick.episodes ? ` · ${pick.episodes} bölüm` : ""}
              </span>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/12 px-2.5 py-1 text-xs font-semibold text-primary">
                <Play className="size-3 fill-current" aria-hidden="true" />
                Sayfayı aç
              </span>
            </span>
          </Link>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Kararsız mısın?
            </p>
            <p className="mt-1 text-lg font-semibold leading-snug tracking-[-0.02em]">
              Bu akşam ne izleyeceğine biz karar verelim
            </p>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
              En yüksek puanlı yapımlardan birini seçeriz. Beğenmezsen tekrar bas.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={roll}
          className="press inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Dices className="size-4" aria-hidden="true" />
          {pick ? "Başka öner" : "Benim için seç"}
        </button>
      </div>
    </div>
  );
}
