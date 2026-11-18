"use client";

import { Star } from "lucide-react";
import { formatStars, nextRatingOnTap } from "@serialanime/shared";

interface StarRatingProps {
  /** 0,5–5 yıldız ya da null. */
  value: number | null;
  onChange: (next: number | null) => void;
  disabled?: boolean;
}

/**
 * 5 yıldız, yarım adımlı puan. Yarım puan için aynı yıldıza tekrar dokunulur
 * (44 px hedefler yarım yıldıza bölünmez); üçüncü dokunuş puanı kaldırır.
 */
export function StarRating({ value, onChange, disabled }: StarRatingProps) {
  const halfSteps = value === null ? null : Math.round(value * 2);

  return (
    <div>
      <div role="radiogroup" aria-label="Puanın" className="flex items-center">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = value === null ? 0 : Math.min(Math.max(value - (star - 1), 0), 1);
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={fill === 1}
              aria-label={`${star} yıldız`}
              disabled={disabled}
              onClick={() => {
                const next = nextRatingOnTap(halfSteps, star);
                onChange(next === null ? null : next / 2);
              }}
              className="relative grid size-11 place-items-center disabled:opacity-60"
            >
              <Star className="size-7 text-line" strokeWidth={1.75} aria-hidden="true" />
              {/* Dolgu soldan sağa kırpılır: yarım puan yıldızın SOL yarısını doldurur.
                  (Genişliği ortadan kırpmak yıldızın ortasını gösteriyordu — yarım yıldız hatası.) */}
              <span className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
                <span
                  className="block size-7 overflow-hidden"
                  style={{ clipPath: `inset(0 ${Math.round((1 - fill) * 100)}% 0 0)` }}
                >
                  <Star className="size-7 shrink-0 fill-mikan text-mikan" strokeWidth={1.75} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
        {halfSteps === null ? "Puan vermek için yıldıza dokun" : `Puanın: ${formatStars(halfSteps)} / 5`}
      </p>
    </div>
  );
}
