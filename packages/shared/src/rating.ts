import { fail, ok, type Result } from "./result";

/** Puan, veritabanında YARIM YILDIZ adımı olarak saklanır: 1 (0,5★) … 10 (5★). Kayan nokta hatası olmaz. */
export const RATING_MIN_HALF_STEPS = 1;
export const RATING_MAX_HALF_STEPS = 10;

export type RatingError = "not_number" | "out_of_range" | "not_half_step";

export const RATING_ERROR_MESSAGES: Record<RatingError, string> = {
  not_number: "Puan bir sayı olmalı.",
  out_of_range: "Puan 0,5 ile 5 arasında olmalı.",
  not_half_step: "Puan yarım yıldız adımlarıyla verilir (ör. 3,5).",
};

/** İstemciden gelen yıldız değerini (0,5–5) yarım adım tamsayısına çevirir ve doğrular. */
export function validateRating(stars: unknown): Result<number, RatingError> {
  if (typeof stars !== "number" || !Number.isFinite(stars)) return fail("not_number");
  if (stars < 0.5 || stars > 5) return fail("out_of_range");
  const halfSteps = stars * 2;
  if (!Number.isInteger(halfSteps)) return fail("not_half_step");
  return ok(halfSteps);
}

export function halfStepsToStars(halfSteps: number): number {
  return halfSteps / 2;
}

/** Türkçe biçim: 4 → "4", 3.5 → "3,5". */
export function formatStars(halfSteps: number): string {
  return new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(
    halfStepsToStars(halfSteps),
  );
}

/**
 * Yıldıza dokunma mantığı (mobilde yarım yıldız için ayrı kontrol gerekmez):
 *  - yeni yıldıza dokun → o yıldızın tamı,
 *  - seçili yıldıza tekrar dokun → yarım (N − 0,5),
 *  - yarım olana tekrar dokun → puanı kaldır.
 */
export function nextRatingOnTap(currentHalfSteps: number | null, tappedStar: number): number | null {
  const whole = tappedStar * 2;
  if (currentHalfSteps === whole) return whole - 1;
  if (currentHalfSteps === whole - 1) return null;
  return whole;
}

/** Yarım adımların toplamı ve adedinden ortalama yıldız (1 ondalık). Oy yoksa null. */
export function averageStars(sumHalfSteps: number, count: number): number | null {
  if (count <= 0) return null;
  return Math.round((sumHalfSteps / count / 2) * 10) / 10;
}
