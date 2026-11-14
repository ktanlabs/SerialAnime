"use client";

import { useId } from "react";
import type { BadgeRarity, BadgeSymbol } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";

/**
 * Rozet madalyonları.
 *
 * Her nadirlik farklı bir gövde silueti kullanır (disk → kalkan → altıgen → defne tacı),
 * her sembolün de kendi vurgu rengi vardır. Böylece rozetler 40 px'te bile birbirinden
 * ayrılır; süsleme yerine biçim ve renk konuşur.
 */
const RARITY: Record<
  BadgeRarity,
  { from: string; via: string; to: string; line: string; rim: string; plate: string; glow: string }
> = {
  common: {
    from: "#B9C6CE",
    via: "#7C8F9B",
    to: "#475A66",
    line: "#E9F2F6",
    rim: "#D6E2E8",
    plate: "#22303A",
    glow: "#9FC4D6",
  },
  rare: {
    from: "#8FD8EA",
    via: "#3E93B8",
    to: "#1E4F6B",
    line: "#DFF6FF",
    rim: "#A9E4F4",
    plate: "#12303F",
    glow: "#5FC8E8",
  },
  epic: {
    from: "#F3A7C4",
    via: "#C2517F",
    to: "#68213F",
    line: "#FFE1EC",
    rim: "#F7BBD1",
    plate: "#3A1124",
    glow: "#F27BA8",
  },
  legendary: {
    from: "#FFE49A",
    via: "#D9A032",
    to: "#7A4C10",
    line: "#FFF6D6",
    rim: "#FFD97A",
    plate: "#3A2606",
    glow: "#FFC94D",
  },
};

/** Sembolün kendi vurgu rengi: aynı nadirlikteki rozetler bile farklı okunur. */
const SYMBOL_ACCENT: Record<BadgeSymbol, string> = {
  spark: "#FFE9A8",
  heart: "#FFB3CC",
  quill: "#D7E4F2",
  star: "#FFD37A",
  moon: "#C9D6FF",
  book: "#E8D9C0",
  wave: "#9FE8E0",
  bolt: "#FFE066",
  flame: "#FFB37A",
  crown: "#FFDF8A",
  sakura: "#FFC2DA",
  eye: "#B9F0E4",
  compass: "#BFE3FF",
  ribbon: "#F6B7C9",
};

/** Her rozetin merkezindeki özgün amblem (24x24 kutuya ortalanmış çizimler). */
const SYMBOL_PATHS: Record<BadgeSymbol, string> = {
  spark: "M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2z",
  heart: "M12 20s-7.2-4.4-7.2-9.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.2 3.1C19.2 15.6 12 20 12 20z",
  quill: "M20 3c-6.5.6-10.8 4-12.6 9.3L5 19l1.2.8 3.3-2.3C15.2 14.7 18.8 9.7 20 3zM8.6 15.8c1-3.8 3.6-6.5 7.4-8.2-2.9 2.5-4.9 5.5-5.9 9.2z",
  star: "M12 3l2.5 5.4 5.9.8-4.3 4.1 1 5.9-5.1-2.9-5.1 2.9 1-5.9L3.6 9.2l5.9-.8L12 3z",
  moon: "M15.5 3.2a8.7 8.7 0 1 0 5.3 13.6A9.2 9.2 0 0 1 15.5 3.2z",
  book: "M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 0 5 21V4.5zM8 6h8M8 9.5h8",
  wave: "M3 13c2.2-3.4 4.4-3.4 6.6 0s4.4 3.4 6.6 0 4.4-3.4 4.8-2M3 17c2.2-3.4 4.4-3.4 6.6 0s4.4 3.4 6.6 0 4.4-3.4 4.8-2",
  bolt: "M13.5 2 5 13h5l-1.5 9L19 10h-5l-.5-8z",
  flame: "M12 2c1.4 4.2-.7 5.6-2.2 7.5C8 11.7 7 13.5 7 15.6A5 5 0 0 0 17 16c0-4.5-3-6.2-3-9.5-1.2.9-1.8 2-2 3.4C10.7 7.3 11.6 4.6 12 2z",
  crown: "M3 8l4.2 3L12 4l4.8 7L21 8l-1.6 10H4.6L3 8z",
  sakura: "M12 3c1.8 2.3 1.8 4.8 0 6.4 2.6-.6 4.8.4 5.7 2.7-2.6.9-4.8.2-6.3-1.4.9 2.5.3 4.8-1.4 6.3-1.7-1.5-2.3-3.8-1.4-6.3-1.5 1.6-3.7 2.3-6.3 1.4.9-2.3 3.1-3.3 5.7-2.7-1.8-1.6-1.8-4.1 0-6.4z",
  eye: "M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12zm10 2.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z",
  compass: "M12 2l2.1 5.9L20 10l-5.9 2.1L12 18l-2.1-5.9L4 10l5.9-2.1L12 2zM12 9.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z",
  ribbon: "M12 3a4.5 4.5 0 0 0-1.6 8.7L8 21l4-2.2 4 2.2-2.4-9.3A4.5 4.5 0 0 0 12 3zm0 6.4A2 2 0 1 1 12 5a2 2 0 0 1 0 4.4z",
};

const STROKE_SYMBOLS = new Set<BadgeSymbol>(["book", "wave"]);

interface BadgeArtProps {
  symbol: BadgeSymbol;
  rarity: BadgeRarity;
  earned?: boolean;
  size?: number;
  className?: string;
  title?: string;
}

export function BadgeArt({ symbol, rarity, earned = true, size = 56, className, title }: BadgeArtProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const palette = RARITY[rarity];
  const accent = SYMBOL_ACCENT[symbol];
  const gradientId = `badge-metal-${id}`;
  const shadeId = `badge-shade-${id}`;
  const glowId = `badge-glow-${id}`;
  const symbolPath = SYMBOL_PATHS[symbol];

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={cn("shrink-0", !earned && "opacity-35 saturate-0", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor={palette.from} />
          <stop offset="46%" stopColor={palette.via} />
          <stop offset="100%" stopColor={palette.to} />
        </linearGradient>
        <radialGradient id={shadeId} cx="38%" cy="28%" r="76%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.38" />
        </radialGradient>
        <radialGradient id={glowId} cx="50%" cy="46%" r="55%">
          <stop offset="0%" stopColor={palette.glow} stopOpacity="0.5" />
          <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
        </radialGradient>
      </defs>

      {earned ? <circle cx="32" cy="32" r="31" fill={`url(#${glowId})`} /> : null}

      {/* Gövde: nadirliğe göre siluet */}
      {rarity === "common" ? (
        <g>
          <circle cx="32" cy="32" r="26.5" fill={`url(#${gradientId})`} stroke={palette.rim} strokeWidth="1.6" />
          <circle cx="32" cy="32" r="21.5" fill="none" stroke={palette.line} strokeOpacity="0.55" strokeWidth="1" />
        </g>
      ) : null}

      {rarity === "rare" ? (
        <g>
          <path
            d="M32 4l22 7v19c0 13-10 23-22 29C20 53 10 43 10 30V11z"
            fill={`url(#${gradientId})`}
            stroke={palette.rim}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M32 9l17 5.4V30c0 10.4-7.6 18.8-17 24-9.4-5.2-17-13.6-17-24V14.4z"
            fill="none"
            stroke={palette.line}
            strokeOpacity="0.4"
            strokeWidth="1"
          />
        </g>
      ) : null}

      {rarity === "epic" ? (
        <g>
          <path
            d="M32 3l24 14.5v27L32 59 8 44.5v-27z"
            fill={`url(#${gradientId})`}
            stroke={palette.rim}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M32 8l19.5 11.8v22.4L32 54 12.5 42.2V19.8z" fill="none" stroke={palette.line} strokeOpacity="0.4" />
          <g stroke={palette.line} strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round">
            <path d="M10 24l-6 2M54 24l6 2M10 40l-6 2M54 40l6 2" />
          </g>
        </g>
      ) : null}

      {rarity === "legendary" ? (
        <g>
          <circle cx="32" cy="32" r="25" fill={`url(#${gradientId})`} stroke={palette.rim} strokeWidth="1.8" />
          <circle cx="32" cy="32" r="20.4" fill="none" stroke={palette.line} strokeOpacity="0.5" />
          {/* Defne yaprakları */}
          <g fill={palette.line} opacity="0.8">
            {[0, 1, 2, 3, 4].map((index) => (
              <ellipse
                key={`ll-${index}`}
                cx={10 + index * 1.9}
                cy={42 - index * 6}
                rx="3.4"
                ry="1.7"
                transform={`rotate(${-55 + index * 14} ${10 + index * 1.9} ${42 - index * 6})`}
              />
            ))}
            {[0, 1, 2, 3, 4].map((index) => (
              <ellipse
                key={`lr-${index}`}
                cx={54 - index * 1.9}
                cy={42 - index * 6}
                rx="3.4"
                ry="1.7"
                transform={`rotate(${55 - index * 14} ${54 - index * 1.9} ${42 - index * 6})`}
              />
            ))}
          </g>
          <path d="M32 1.8l2.5 5.2 5.7.8-4.1 4 1 5.7L32 14.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill={palette.line} />
        </g>
      ) : null}

      <g fill={`url(#${shadeId})`}>
        {rarity === "common" ? <circle cx="32" cy="32" r="26.5" /> : null}
        {rarity === "rare" ? <path d="M32 4l22 7v19c0 13-10 23-22 29C20 53 10 43 10 30V11z" /> : null}
        {rarity === "epic" ? <path d="M32 3l24 14.5v27L32 59 8 44.5v-27z" /> : null}
        {rarity === "legendary" ? <circle cx="32" cy="32" r="25" /> : null}
      </g>

      {/* Gövde üzerindeki kadran çizgileri: madalya hissi */}
      <g stroke={palette.line} strokeOpacity="0.35" strokeWidth="0.8">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <path
            key={angle}
            d="M32 7.6v3.2"
            transform={`rotate(${angle} 32 32)`}
            strokeLinecap="round"
          />
        ))}
      </g>

      {/* Sembol plakası — vurgu rengi sembole göre değişir */}
      <circle cx="32" cy="33" r="14.6" fill={palette.plate} fillOpacity="0.86" stroke={accent} strokeOpacity="0.5" strokeWidth="1" />
      <g transform="translate(20 21)">
        {STROKE_SYMBOLS.has(symbol) ? (
          <path d={symbolPath} fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d={symbolPath} fill={accent} stroke={palette.plate} strokeWidth="0.5" strokeLinejoin="round" />
        )}
      </g>

      {/* Alt şerit: nadirlikte üç çentik */}
      {rarity === "legendary" ? (
        <g fill={palette.line}>
          <circle cx="26" cy="52.4" r="1.2" />
          <circle cx="32" cy="53" r="1.4" />
          <circle cx="38" cy="52.4" r="1.2" />
        </g>
      ) : null}
    </svg>
  );
}
