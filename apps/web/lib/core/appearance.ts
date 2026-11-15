/**
 * Görünüm tercihleri — tema (açık/koyu) dışındaki kişiselleştirme.
 *
 * Tek bir localStorage anahtarında saklanır ve <html> üzerine veri öznitelikleri yazar:
 *   data-accent  → vurgu rengi (hue, --accent-h değişkeniyle)
 *   data-radius  → köşe yuvarlaklığı
 *   data-font    → yazı ölçeği
 *   data-motion  → hareket (animasyon) seviyesi
 *   data-glow    → arka plan parıltısı
 *
 * Tümü CSS değişkenleriyle uygulanır: JS yalnızca birkaç öznitelik yazar, düzen yeniden hesaplanmaz.
 */

export const APPEARANCE_STORAGE_KEY = "serialanime-appearance";

export const ACCENT_PRESETS = [
  { id: "kobalt", label: "Kobalt", hue: 250 },
  { id: "petrol", label: "Petrol", hue: 200 },
  { id: "ramune", label: "Ramune", hue: 232 },
  { id: "sakura", label: "Sakura", hue: 355 },
  { id: "mikan", label: "Mikan", hue: 60 },
  { id: "matcha", label: "Matcha", hue: 150 },
  { id: "lavanta", label: "Lavanta", hue: 292 },
  { id: "mercan", label: "Mercan", hue: 28 },
  { id: "altin", label: "Altın", hue: 85 },
  { id: "gok", label: "Gök", hue: 250 },
] as const;

export type AccentId = (typeof ACCENT_PRESETS)[number]["id"] | "custom";

export const RADIUS_STYLES = [
  { id: "soft", label: "Yumuşak" },
  { id: "sharp", label: "Keskin" },
  { id: "round", label: "Yuvarlak" },
] as const;
export type RadiusId = (typeof RADIUS_STYLES)[number]["id"];

export const FONT_SCALES = [
  { id: "small", label: "Küçük" },
  { id: "normal", label: "Normal" },
  { id: "large", label: "Büyük" },
] as const;
export type FontScaleId = (typeof FONT_SCALES)[number]["id"];

export const MOTION_LEVELS = [
  { id: "full", label: "Tam" },
  { id: "calm", label: "Sakin" },
] as const;
export type MotionLevelId = (typeof MOTION_LEVELS)[number]["id"];

export interface Appearance {
  accent: AccentId;
  /** 0–360 arası OKLCH renk açısı. Preset seçilince preset değerine eşitlenir. */
  hue: number;
  radius: RadiusId;
  fontSize: FontScaleId;
  motion: MotionLevelId;
  glow: boolean;
}

export const DEFAULT_APPEARANCE: Appearance = {
  // Varsayılan: nötr yüzeyler + kobalt vurgu. Sakura yalnızca marka ve beğeni
  // rengi olarak kalır; arayüzün tamamını renge boyamaz.
  accent: "kobalt",
  hue: 250,
  radius: "soft",
  fontSize: "normal",
  motion: "full",
  glow: false,
};

export function accentHue(accent: AccentId, hue: number): number {
  const preset = ACCENT_PRESETS.find((item) => item.id === accent);
  return preset ? preset.hue : hue;
}

export function isAccentId(value: unknown): value is AccentId {
  return value === "custom" || ACCENT_PRESETS.some((preset) => preset.id === value);
}

function isOneOf<T extends string>(value: unknown, options: readonly { id: T }[]): value is T {
  return typeof value === "string" && options.some((option) => option.id === value);
}

/**
 * `useSyncExternalStore` aynı değeri döndürmeyi bekler; her çağrıda yeni nesne üretmek sonsuz döngüye
 * yol açar. Bu yüzden son okunan ham metin ve nesne önbelleğe alınır, yalnızca depo değişince yenilenir.
 */
let cachedRaw: string | null = null;
let cachedValue: Appearance = DEFAULT_APPEARANCE;

/** Depodaki değeri (bozuksa varsayılanlarla) okur. Sunucuda da çağrılabilir. */
export function readAppearance(): Appearance {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) {
      cachedRaw = null;
      cachedValue = DEFAULT_APPEARANCE;
      return cachedValue;
    }
    if (raw === cachedRaw) return cachedValue;

    const parsed = JSON.parse(raw) as Partial<Appearance>;
    cachedRaw = raw;
    cachedValue = {
      accent: isAccentId(parsed.accent) ? parsed.accent : DEFAULT_APPEARANCE.accent,
      hue: typeof parsed.hue === "number" && Number.isFinite(parsed.hue) ? Math.round(parsed.hue) : DEFAULT_APPEARANCE.hue,
      radius: isOneOf<RadiusId>(parsed.radius, RADIUS_STYLES) ? parsed.radius : DEFAULT_APPEARANCE.radius,
      fontSize: isOneOf<FontScaleId>(parsed.fontSize, FONT_SCALES) ? parsed.fontSize : DEFAULT_APPEARANCE.fontSize,
      motion: isOneOf<MotionLevelId>(parsed.motion, MOTION_LEVELS) ? parsed.motion : DEFAULT_APPEARANCE.motion,
      glow: typeof parsed.glow === "boolean" ? parsed.glow : DEFAULT_APPEARANCE.glow,
    };
    return cachedValue;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

const listeners = new Set<() => void>();

export function subscribeToAppearance(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Tercihi <html>'e uygular ve kaydeder. */
export function applyAppearance(next: Appearance): void {
  const root = document.documentElement;
  const hue = accentHue(next.accent, next.hue);

  root.dataset.accent = next.accent;
  root.dataset.radius = next.radius;
  root.dataset.font = next.fontSize;
  root.dataset.motion = next.motion;
  root.dataset.glow = next.glow ? "on" : "off";
  root.style.setProperty("--accent-h", String(hue));

  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* depolama kapalı olabilir; tercih bu oturumda yine de uygulanır */
  }

  listeners.forEach((listener) => listener());
}

/**
 * İlk boyamadan önce çalışır — tema betiğiyle birlikte <head>'e konur (yanıp sönme olmaz).
 * Bağımlılıksız ve küçük tutulur.
 */
export const APPEARANCE_INIT_SCRIPT = `(function(){try{var r=document.documentElement;var raw=localStorage.getItem(${JSON.stringify(
  APPEARANCE_STORAGE_KEY,
)});var a={accent:"kobalt",hue:250,radius:"soft",fontSize:"normal",motion:"full",glow:false};if(raw){var p=JSON.parse(raw);for(var k in a){if(p[k]!==undefined)a[k]=p[k]}}var hue={kobalt:250,petrol:200,ramune:215,sakura:355,mikan:60,matcha:150,lavanta:292,mercan:28,altin:85,gok:250}[a.accent];if(hue===undefined)hue=Number(a.hue)||250;r.dataset.accent=a.accent;r.dataset.radius=a.radius;r.dataset.font=a.fontSize;r.dataset.motion=a.motion;r.dataset.glow=a.glow?"on":"off";r.style.setProperty("--accent-h",String(hue))}catch(e){}})();`;
