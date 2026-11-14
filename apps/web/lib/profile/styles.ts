import { MARKET_ITEMS, getMarketItem, type MarketItemKind } from "@serialanime/shared";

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
  aurora_flow: "ring-2 ring-teal-300 frame-anim-aurora",
  flame_dance: "ring-2 ring-orange-400 frame-anim-flame",
  cyber_glitch: "ring-2 ring-fuchsia-400 frame-anim-cyber",
  rainbow_orbit: "ring-2 ring-sky-400 frame-anim-rainbow",
  heartbeat: "ring-2 ring-pink-400 frame-anim-heartbeat",
  snowfall: "ring-2 ring-sky-200 frame-anim-snow",
  thunder: "ring-2 ring-yellow-300 frame-anim-thunder",
  pulse: "ring-2 ring-accent frame-anim-pulse",
  celestial: "ring-2 ring-amber-300 frame-anim-celestial",
  void_bloom: "ring-2 ring-violet-500 frame-anim-void",
  prism_cycle: "ring-2 ring-fuchsia-400 frame-anim-prism",
  sakura_storm: "ring-2 ring-pink-300 frame-anim-sakura-storm",
  abyss_current: "ring-2 ring-cyan-400 frame-anim-abyss",
  solar_flare: "ring-2 ring-orange-400 frame-anim-solar",
  frost_crown: "ring-2 ring-sky-200 frame-anim-frost",
  neon_heart: "ring-2 ring-fuchsia-500 frame-anim-neon-heart",
};

const BANNER_CLASSES: Record<string, string> = {
  banner_aurora: "banner-aurora",
  banner_sunset_wave: "banner-sunset-wave",
  banner_cyber_grid: "banner-cyber-grid",
  banner_sakura_wind: "banner-sakura-wind",
  banner_starry_night: "banner-starry-night",
  banner_ember: "banner-ember",
  moonlit_torii: "banner-moonlit-torii",
  neon_district: "banner-neon-district",
  petal_sea: "banner-petal-sea",
  aurora_peak: "banner-aurora-peak",
};

const NAME_EFFECT_CLASSES: Record<string, string> = {
  sparkle: "text-fg",
  glow: "text-accent drop-shadow-[0_0_8px_var(--accent)]",
  shimmer: "bg-gradient-to-r from-accent via-mikan to-accent bg-clip-text text-transparent",
  aurora_shine: "name-anim-aurora",
  gold_leaf: "name-anim-gold",
  neon_pulse: "name-anim-neon",
  ink_bleed: "name-anim-ink",
};

/** Market önizlemelerinde tek bir değerin sınıfını almak için. */
export function frameClass(value: string): string {
  return FRAME_CLASSES[value] ?? "";
}

export function nameEffectClass(value: string): string {
  return NAME_EFFECT_CLASSES[value] ?? "text-fg";
}

export function bannerClass(value: string): string {
  return BANNER_CLASSES[value] ?? "";
}

/** Sunucudan gelen `equipped_items` kaydını görsel sınıflara çevirir. */
export interface ProfileStyle {
  /** Kapak arka planı (CSS background değeri) ya da null. */
  cover: string | null;
  /** Hareketli banner sınıfı; varsa kapağın üstünde çizilir. */
  bannerClass: string;
  /** Marketten kuşanılmış avatar yolu. */
  avatar: string | null;
  frameClass: string;
  nameClass: string;
}

export function styleFromEquipped(equipped: Record<string, string>): ProfileStyle {
  const frame = equipped.avatar_frame ? getMarketItem(equipped.avatar_frame) : null;
  const banner = equipped.profile_banner ? getMarketItem(equipped.profile_banner) : null;
  const gradient = equipped.profile_gradient ? getMarketItem(equipped.profile_gradient) : null;
  const nameEffect = equipped.name_effect ? getMarketItem(equipped.name_effect) : null;
  const avatar = equipped.avatar ? getMarketItem(equipped.avatar) : null;

  return {
    cover: gradient?.kind === "profile_gradient" ? gradient.value : null,
    bannerClass: banner?.kind === "profile_banner" ? bannerClass(banner.value) : "",
    avatar: avatar?.kind === "avatar" ? avatar.value : null,
    frameClass: frame ? (FRAME_CLASSES[frame.value] ?? "") : "",
    nameClass: nameEffect ? (NAME_EFFECT_CLASSES[nameEffect.value] ?? "") : "text-fg",
  };
}

export interface EquippableItem {
  id: string;
  kind: MarketItemKind;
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
