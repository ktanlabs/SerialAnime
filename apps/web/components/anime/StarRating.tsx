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
 *
 * Dolgu, taşan bir şerit yerine `clip-path` ile kırpılır: yarım yıldızda ikon
 * kaymaz, her yoğunlukta tam oturur. `pathLength` dolgunun yüzdesini taşır.
 */
export function StarRating({ value, onChange, disabled }: StarRatingProps) {
  const halfSteps = value === null ? null : Math.round(value * 2);

  return (
    <div>
      <div role="radiogroup" aria-label="Puanın" className="flex items-center">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = value === null ? 0 : Math.min(Math.max(value - (star - 1), 0), 1);
          const percent = Math.round(fill * 100);
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={fill >= 0.5}
              aria-label={`${star} yıldız${fill > 0 && fill < 1 ? " (yarım)" : ""}`}
              disabled={disabled}
              onClick={() => {
                const next = nextRatingOnTap(halfSteps, star);
                onChange(next === null ? null : next / 2);
              }}
              className="group relative grid size-11 place-items-center rounded-full transition-transform active:scale-95 disabled:opacity-60"
            >
              <Star className="size-7 text-line transition-colors group-hover:text-mikan/50" strokeWidth={1.75} aria-hidden="true" />
              {percent > 0 ? (
                <Star
                  className="absolute left-1/2 top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 fill-mikan text-mikan"
                  strokeWidth={1.75}
                  aria-hidden="true"
                  style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
                />
              ) : null}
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
