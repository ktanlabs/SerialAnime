import { MARKET_ITEMS, getMarketItem } from "@serialanime/shared";

/**
 * Market öğelerinin görsel karşılıkları. Sınıflar bilerek burada (statik) yazılı:
 * Tailwind yalnızca kaynakta geçen sınıf adlarını üretir.
 */
const FRAME_CLASSES: Record<string, string> = {
  sakura: "ring-2 ring-pink-300 shadow-[0_0_0_3px_rgb(244_114_182/0.28)]",
  neon: "ring-2 ring-cyan-400 shadow-[0_0_16px_rgb(34_211_238/0.6)]",
  galaxy: "ring-2 ring-violet-400 shadow-[0_0_20px_rgb(139_92_246/0.6)]",
  gold: "ring-2 ring-amber-400 shadow-[0_0_18px_rgb(251_191_36/0.55)]",
  fire: "ring-2 ring-orange-500 shadow-[0_0_18px_rgb(249_115_22/0.6)]",
  holo: "ring-2 ring-emerald-300 shadow-[0_0_18px_rgb(110_231_183/0.55)]",
  aurora: "ring-2 ring-teal-300 shadow-[0_0_20px_rgb(45_212_191/0.5)]",
  pixel: "ring-2 ring-lime-400 shadow-[0_0_0_3px_rgb(163_230_53/0.25)]",
};

const NAME_EFFECT_CLASSES: Record<string, string> = {
  sparkle: "text-fg",
  glow: "text-accent drop-shadow-[0_0_8px_var(--accent)]",
  shimmer: "bg-gradient-to-r from-accent via-mikan to-accent bg-clip-text text-transparent",
};

/** Market önizlemelerinde tek bir değerin sınıfını almak için. */
export function frameClass(value: string): string {
  return FRAME_CLASSES[value] ?? "";
}

export function nameEffectClass(value: string): string {
  return NAME_EFFECT_CLASSES[value] ?? "text-fg";
}

/** Sunucudan gelen `equipped_items` kaydını görsel sınıflara çevirir. */
export interface ProfileStyle {
  /** Kapak arka planı (CSS background değeri) ya da null. */
  cover: string | null;
  frameClass: string;
  nameClass: string;
}

export function styleFromEquipped(equipped: Record<string, string>): ProfileStyle {
  const frame = equipped.avatar_frame ? getMarketItem(equipped.avatar_frame) : null;
  const gradient = equipped.profile_gradient ? getMarketItem(equipped.profile_gradient) : null;
  const nameEffect = equipped.name_effect ? getMarketItem(equipped.name_effect) : null;

  return {
    cover: gradient?.kind === "profile_gradient" ? gradient.value : null,
    frameClass: frame ? (FRAME_CLASSES[frame.value] ?? "") : "",
    nameClass: nameEffect ? (NAME_EFFECT_CLASSES[nameEffect.value] ?? "") : "text-fg",
  };
}

export interface EquippableItem {
  id: string;
  kind: "avatar_frame" | "profile_gradient" | "name_effect" | "badge_showcase_slot";
  title: string;
  value: string;
  owned: boolean;
  equipped: boolean;
}

/** Vitrin özelleştiricisinin kullanacağı sahiplik/kuşanma bilgisi. */
export function buildEquippables(owned: Set<string>, equipped: Record<string, string>): EquippableItem[] {
  return MARKET_ITEMS.filter((item) => item.kind !== "badge_showcase_slot").map((item) => ({
    id: item.id,
    kind: item.kind,
    title: item.title,
    value: item.value,
    owned: owned.has(item.id),
    equipped: equipped[item.kind] === item.id,
  }));
}
