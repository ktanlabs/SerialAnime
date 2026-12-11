import { FEATURES, MARKET_ITEMS, getMarketItem, type MarketItemKind } from "@serialanime/shared";
import { BANNER_EQUIP_KIND, bannerFromEquipped } from "./banners";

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
  // Yeni nesil çerçeveler: asıl süs SVG ile çizilir, bu sınıf geri düşüş halkasıdır.
  matcha_glow: "ring-2 ring-emerald-300/80",
  kintsugi: "ring-2 ring-amber-300/80",
  ink_brush: "ring-2 ring-neutral-500/80",
  oni: "ring-2 ring-red-400/80",
  butterfly: "ring-2 ring-violet-300/80",
  sakura_crown: "ring-2 ring-pink-300/80",
  shinigami: "ring-2 ring-purple-300/70",
  kitsune_fire: "ring-2 ring-orange-400/80",
  titan_verdict: "ring-2 ring-amber-500/80",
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
  banner_crimson_dusk: "banner-crimson-dusk",
  banner_ink_wash: "banner-ink-wash",
  banner_neon_shrine: "banner-neon-shrine",
  banner_sakura_night: "banner-sakura-night",
};

const BACKGROUND_CLASSES: Record<string, string> = {
  pbg_petal_drift: "pbg-petal-drift",
  pbg_winter_lake: "pbg-winter-lake",
  pbg_dusk_shrine: "pbg-dusk-shrine",
  pbg_ink_forest: "pbg-ink-forest",
  pbg_neon_alley: "pbg-neon-alley",
  pbg_blood_moon: "pbg-blood-moon",
};

const NAME_EFFECT_CLASSES: Record<string, string> = {
  sparkle: "text-fg",
  glow: "text-accent drop-shadow-[0_0_8px_var(--accent)]",
  shimmer: "bg-gradient-to-r from-accent via-mikan to-accent bg-clip-text text-transparent",
  aurora_shine: "name-anim-aurora",
  gold_leaf: "name-anim-gold",
  neon_pulse: "name-anim-neon",
  ink_bleed: "name-anim-ink",
  name_ember: "name-ember",
  name_frost: "name-frost",
  name_rose: "name-rose",
  name_chrome: "name-chrome",
};

const NAME_FONT_CLASSES: Record<string, string> = {
  mono: "name-font-mono",
  condensed: "name-font-condensed",
  hand: "name-font-hand",
};

/** Market önizlemelerinde tek bir değerin sınıfını almak için. */
export function frameClass(value: string): string {
  return FRAME_CLASSES[value] ?? "";
}

export function nameEffectClass(value: string): string {
  return NAME_EFFECT_CLASSES[value] ?? "text-fg";
}

export function nameFontClass(value: string | null | undefined): string {
  return value ? (NAME_FONT_CLASSES[value] ?? "") : "";
}

export function bannerClass(value: string): string {
  return BANNER_CLASSES[value] ?? "";
}

export function backgroundClass(value: string): string {
  return BACKGROUND_CLASSES[value] ?? "";
}

/** Sunucudan gelen `equipped_items` kaydını görsel sınıflara çevirir. */
export interface ProfileStyle {
  /** Kapak arka planı (CSS background değeri) ya da null. */
  cover: string | null;
  /** Hareketli banner sınıfı; varsa kapağın üstünde çizilir. */
  bannerClass: string;
  /** Marketten kuşanılmış profil arka planı sınıfı. */
  backgroundClass: string;
  /** Profil efekti katmanının sınıfı. */
  effectClass: string;
  /** Marketten kuşanılmış avatar yolu. */
  avatar: string | null;
  frameClass: string;
  frameValue: string | null;
  nameClass: string;
  nameFontClass: string;
  /** Rütbe plaketi: görünen ad ve ton. */
  plaque: { title: string; value: string } | null;
  /** İsim yanındaki animasyonlu amblem değeri. */
  flair: string | null;
}

export function styleFromEquipped(equipped: Record<string, string>): ProfileStyle {
  // Kullanıcının seçtiği düz renk ya da anime kapağı kozmetik ayarından bağımsızdır.
  const equippedBanner = bannerFromEquipped(equipped[BANNER_EQUIP_KIND]);
  const customCover = equippedBanner.cover ?? null;

  // Kozmetikler kapalıyken kuşanılmış market parçaları görünmez; yalnızca varsayılan banner kalır.
  if (!FEATURES.cosmetics) {
    return {
      cover: customCover,
      bannerClass: customCover ? "" : equippedBanner.className,
      backgroundClass: "",
      effectClass: "",
      avatar: null,
      frameClass: "",
      frameValue: null,
      nameClass: "text-fg",
      nameFontClass: "",
      plaque: null,
      flair: null,
    };
  }

  const itemOf = (kind: MarketItemKind) => {
    const id = equipped[kind];
    return id ? getMarketItem(id) : null;
  };

  const frame = itemOf("avatar_frame");
  const banner = itemOf("profile_banner");
  const background = itemOf("profile_background");
  const effect = itemOf("profile_effect");
  const gradient = itemOf("profile_gradient");
  const nameEffect = itemOf("name_effect");
  const nameFont = itemOf("name_font");
  const plaque = itemOf("profile_plaque");
  const flair = itemOf("animated_badge");
  const avatar = itemOf("avatar");

  return {
    cover: customCover ?? (gradient?.kind === "profile_gradient" ? gradient.value : null),
    bannerClass: customCover ? "" : banner?.kind === "profile_banner" ? bannerClass(banner.value) : "",
    backgroundClass: background?.kind === "profile_background" ? backgroundClass(background.value) : "",
    effectClass: effect?.kind === "profile_effect" ? effect.value.replace(/_/g, "-") : "",
    avatar: avatar?.kind === "avatar" ? avatar.value : null,
    frameClass: frame ? (FRAME_CLASSES[frame.value] ?? "") : "",
    frameValue: frame?.value ?? null,
    nameClass: nameEffect ? (NAME_EFFECT_CLASSES[nameEffect.value] ?? "") : "text-fg",
    nameFontClass: nameFont?.kind === "name_font" ? nameFontClass(nameFont.value) : "",
    plaque: plaque?.kind === "profile_plaque" ? { title: plaque.title, value: plaque.value } : null,
    flair: flair?.kind === "animated_badge" ? flair.value : null,
  };
}

export interface EquippableItem {
  id: string;
  kind: MarketItemKind;
  title: string;
  value: string;
  rarity: string;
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
    rarity: item.rarity,
    owned: owned.has(item.id),
    equipped: equipped[item.kind] === item.id,
  }));
}
