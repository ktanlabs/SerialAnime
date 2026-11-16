/** Poster sanatı: katalogda görsel yok — her başlık için deterministik, dergi kapağı hissi veren bir kompozisyon üretilir. */

export type ArtworkPattern = "dots" | "rays" | "grid" | "rings" | "sweep" | "stripes";

const PATTERNS: ArtworkPattern[] = ["dots", "rays", "grid", "rings", "sweep", "stripes"];

export interface Artwork {
  hue: number;
  hueAlt: number;
  pattern: ArtworkPattern;
  angle: number;
  /** 0–1 arası: posterin ne kadar koyu olduğu (metin kontrastı için). */
  depth: number;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function artworkFor(key: string, salt = 0): Artwork {
  const hash = hashString(`${key}#${salt}`);
  const hue = Math.round(hash % 360);
  const hueAlt = (hue + 30 + ((hash >>> 7) % 140)) % 360;
  return {
    hue,
    hueAlt,
    pattern: PATTERNS[(hash >>> 3) % PATTERNS.length] ?? "dots",
    angle: 90 + ((hash >>> 11) % 120),
    depth: 0.5 + (((hash >>> 17) % 40) / 100),
  };
}

/**
 * Arka plan katmanları. Renkler sitenin paletiyle aynı uzayda (OKLCH) üretilir;
 * böylece açık/koyu/amoled temada da doğru okunur.
 */
export function artworkStyle(art: Artwork): { backgroundColor: string; backgroundImage: string } {
  const base = `oklch(${(0.18 + art.depth * 0.12).toFixed(3)} 0.11 ${art.hue})`;
  const mid = `oklch(${(0.34 + art.depth * 0.1).toFixed(3)} 0.15 ${art.hueAlt})`;
  const glow = `oklch(${(0.72).toFixed(3)} 0.16 ${art.hue})`;

  const layers: string[] = [];
  switch (art.pattern) {
    case "dots":
      layers.push(
        `radial-gradient(circle at 50% 50%, ${glow} 0 1.2px, transparent 1.6px)`,
        `radial-gradient(circle at 50% 50%, ${glow} 0 1.6px, transparent 2px)`,
      );
      break;
    case "rays":
      layers.push(`repeating-conic-gradient(from ${art.angle}deg at 30% 20%, ${glow}88 0deg 4deg, transparent 4deg 22deg)`);
      break;
    case "grid":
      layers.push(
        `repeating-linear-gradient(0deg, ${glow}33 0 1px, transparent 1px 22px)`,
        `repeating-linear-gradient(90deg, ${glow}33 0 1px, transparent 1px 22px)`,
      );
      break;
    case "rings":
      layers.push(`repeating-radial-gradient(circle at 65% 35%, ${glow}55 0 1px, transparent 1px 18px)`);
      break;
    case "sweep":
      layers.push(
        `conic-gradient(from ${art.angle}deg at 50% 120%, transparent 0deg, ${glow}55 40deg, transparent 90deg, ${glow}33 200deg, transparent 260deg)`,
      );
      break;
    default:
      layers.push(`repeating-linear-gradient(${art.angle}deg, ${glow}2e 0 6px, transparent 6px 26px)`);
  }

  // Üstte ışık, altta metin için karartma.
  layers.push(
    `radial-gradient(120% 80% at 78% 8%, ${glow}55, transparent 62%)`,
    `linear-gradient(180deg, transparent 28%, oklch(0.08 0.02 ${art.hue} / 0.82) 88%)`,
    `linear-gradient(${art.angle}deg, ${base}, ${mid})`,
  );

  return { backgroundColor: base, backgroundImage: layers.join(", ") };
}

const SMALL_WORDS = new Set(["no", "ni", "to", "wa", "ga", "wo", "de", "the", "of", "a", "an", "and", "in", "on"]);

/** Tipografik monogram: başlığın anlamlı ilk harfleri (ör. "Sousou no Frieren" → "SF"). */
export function monogram(title: string): string {
  const words = title
    .replace(/[^\p{L}\p{N}\s:]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 0 && !SMALL_WORDS.has(word.toLowerCase()));
  const letters = words.slice(0, 2).map((word) => word[0]?.toUpperCase() ?? "");
  return letters.join("") || title.slice(0, 2).toUpperCase();
}

/** Uzun başlıkları tek satırda taşmadan kısaltır. */
export function clampText(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}
