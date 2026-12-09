import type { CSSProperties } from "react";

/*
 * Giriş animasyonu ön ayarları — Unbound'ın reveal-style.ts dosyası.
 * Süre, bulanıklık, kayma ve gecikme CSS değişkenlerine yazılır; animasyon
 * `animate-reveal` yardımcı sınıfıyla CSS'te oynar (hidrasyon beklemez).
 */

export type RevealPreset = "hero" | "showcase" | "heading" | "card" | "scroll";

type RevealTiming = {
  duration: number;
  blur: number;
  offset: string;
  scale: number;
  opacity: number;
};

const PRESETS: Record<RevealPreset, RevealTiming> = {
  hero: { duration: 700, blur: 10, offset: "0.4em", scale: 1, opacity: 0 },
  showcase: { duration: 900, blur: 0, offset: "45%", scale: 1, opacity: 1 },
  heading: { duration: 350, blur: 4, offset: "0.2em", scale: 1, opacity: 0 },
  card: { duration: 300, blur: 0, offset: "12px", scale: 1, opacity: 0 },
  scroll: { duration: 500, blur: 4, offset: "16px", scale: 1, opacity: 0 },
};

const STAGGER_MS = 40;
const STAGGER_CAP = 8;

type CssVariables = CSSProperties & Record<`--${string}`, string | number>;

/** `animate-reveal` sınıfının okuduğu değişkenleri üretir. */
export function revealStyle(preset: RevealPreset, delay: number = 0): CssVariables {
  const { duration, blur, offset, scale, opacity } = PRESETS[preset];

  return {
    "--reveal-duration": `${duration}ms`,
    "--reveal-blur": `${blur}px`,
    "--reveal-offset": offset,
    "--reveal-scale": scale,
    "--reveal-opacity": opacity,
    "--reveal-delay": `${delay}ms`,
  };
}

/** Birlikte giren listenin tek öğesi; geçiş sınırlandırılır ki uzun ızgara beklemesin. */
export function staggerStyle(index: number, preset: RevealPreset = "card"): CssVariables {
  return revealStyle(preset, Math.min(index, STAGGER_CAP) * STAGGER_MS);
}
