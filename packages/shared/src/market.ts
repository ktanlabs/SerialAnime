import { fail, ok, type Result } from "./result";

export const MARKET_ITEM_KINDS = [
  "avatar_frame",
  "profile_banner",
  "profile_gradient",
  "name_effect",
  "avatar",
  "badge_showcase_slot",
] as const;
export type MarketItemKind = (typeof MARKET_ITEM_KINDS)[number];

export const MARKET_ITEM_KIND_LABELS: Record<MarketItemKind, string> = {
  avatar_frame: "Avatar çerçevesi",
  profile_banner: "Profil bannerı",
  profile_gradient: "Profil gradyanı",
  name_effect: "İsim efekti",
  avatar: "Profil fotoğrafı",
  badge_showcase_slot: "Vitrin yuvası",
};

export interface MarketItemDefinition {
  id: string;
  kind: MarketItemKind;
  title: string;
  description: string;
  priceCredits: number;
  /** CSS'e uygulanacak değer (gradyan/efekt için); çerçeve gibi görsel öğelerde asset yolu. */
  value: string;
}

/**
 * Market kataloğu (Modül 9/10). Kod içinde sabit — DB'de yalnızca SATIN ALMA kaydı tutulur.
 * Yeni öğe eklemek bir dağıtımdır; canlı düzenleme Faz 7'de admin panelinden gelecek.
 */
export const MARKET_ITEMS: readonly MarketItemDefinition[] = [
  {
    id: "frame_sakura",
    kind: "avatar_frame",
    title: "Sakura Çerçeve",
    description: "Profiline zarif bir kiraz çiçeği çerçevesi.",
    priceCredits: 150,
    value: "sakura",
  },
  {
    id: "frame_neon",
    kind: "avatar_frame",
    title: "Neon Çerçeve",
    description: "Parlak, canlı bir neon çerçeve.",
    priceCredits: 200,
    value: "neon",
  },
  {
    id: "gradient_sunset",
    kind: "profile_gradient",
    title: "Gün Batımı",
    description: "Turuncudan mora yumuşak bir geçiş.",
    priceCredits: 120,
    value: "linear-gradient(135deg, oklch(0.75 0.15 40), oklch(0.55 0.18 320))",
  },
  {
    id: "gradient_ocean",
    kind: "profile_gradient",
    title: "Okyanus",
    description: "Derin maviden turkuaza geçiş.",
    priceCredits: 120,
    value: "linear-gradient(135deg, oklch(0.45 0.15 250), oklch(0.7 0.14 200))",
  },
  {
    id: "frame_galaxy",
    kind: "avatar_frame",
    title: "Galaksi Çerçeve",
    description: "Yıldız tozu ve mor bir hâle.",
    priceCredits: 240,
    value: "galaxy",
  },
  {
    id: "frame_gold",
    kind: "avatar_frame",
    title: "Altın Çerçeve",
    description: "Sakin ve pahalı duran klasik.",
    priceCredits: 300,
    value: "gold",
  },
  {
    id: "frame_fire",
    kind: "avatar_frame",
    title: "Alev Çerçeve",
    description: "Animasyonun tam ortasından gelen sıcaklık.",
    priceCredits: 260,
    value: "fire",
  },
  {
    id: "frame_holo",
    kind: "avatar_frame",
    title: "Hologram Çerçeve",
    description: "Fütüristik, sera yeşili parıltı.",
    priceCredits: 280,
    value: "holo",
  },
  {
    id: "frame_aurora",
    kind: "avatar_frame",
    title: "Kutup Işığı",
    description: "Yeşil-mavi akan bir hâle.",
    priceCredits: 320,
    value: "aurora",
  },
  {
    id: "frame_pixel",
    kind: "avatar_frame",
    title: "Piksel Çerçeve",
    description: "Retro oyun estetiği sevenlere.",
    priceCredits: 140,
    value: "pixel",
  },
  {
    id: "gradient_sakura",
    kind: "profile_gradient",
    title: "Sakura Bahçesi",
    description: "Pembe çiçeklerden yumuşak bir kapak.",
    priceCredits: 140,
    value: "linear-gradient(135deg, oklch(0.82 0.12 350), oklch(0.62 0.15 320))",
  },
  {
    id: "gradient_midnight",
    kind: "profile_gradient",
    title: "Gece Yarısı",
    description: "Koyu lacivertten mora sakin bir geçiş.",
    priceCredits: 140,
    value: "linear-gradient(135deg, oklch(0.32 0.09 265), oklch(0.45 0.14 300))",
  },
  {
    id: "gradient_forest",
    kind: "profile_gradient",
    title: "Orman Sisi",
    description: "Yeşilin en huzurlu tonları.",
    priceCredits: 140,
    value: "linear-gradient(135deg, oklch(0.4 0.09 160), oklch(0.62 0.12 140))",
  },
  {
    id: "name_effect_glow",
    kind: "name_effect",
    title: "Işıma",
    description: "Kullanıcı adın hafifçe parlar.",
    priceCredits: 220,
    value: "glow",
  },
  {
    id: "name_effect_shimmer",
    kind: "name_effect",
    title: "Dalgalanma",
    description: "Renk geçişli, dikkat çeken bir isim.",
    priceCredits: 280,
    value: "shimmer",
  },
  {
    id: "name_effect_sparkle",
    kind: "name_effect",
    title: "Parıltı",
    description: "Kullanıcı adının yanında hafif bir parıltı.",
    priceCredits: 250,
    value: "sparkle",
  },
  {
    id: "showcase_slot_extra",
    kind: "badge_showcase_slot",
    title: "Ekstra vitrin yuvası",
    description: "Profilinde bir rozet daha sergile.",
    priceCredits: 300,
    value: "1",
  },

  /* ---- Animasyonlu (GIF hissi veren) çerçeveler ---- */
  {
    id: "frame_aurora_flow",
    kind: "avatar_frame",
    title: "Kutup Işığı Akışı",
    description: "Yeşilden mora akan, canlı bir hâle.",
    priceCredits: 340,
    value: "aurora_flow",
  },
  {
    id: "frame_flame_dance",
    kind: "avatar_frame",
    title: "Alev Dansı",
    description: "Nefes alan turuncu alev halkası.",
    priceCredits: 320,
    value: "flame_dance",
  },
  {
    id: "frame_cyber_glitch",
    kind: "avatar_frame",
    title: "Siber Parazit",
    description: "Pembe-mavi neon arasında titreyen çerçeve.",
    priceCredits: 360,
    value: "cyber_glitch",
  },
  {
    id: "frame_rainbow_orbit",
    kind: "avatar_frame",
    title: "Gökkuşağı Yörüngesi",
    description: "Renkleri dönen, kutlama havasında bir çerçeve.",
    priceCredits: 300,
    value: "rainbow_orbit",
  },
  {
    id: "frame_heartbeat",
    kind: "avatar_frame",
    title: "Kalp Atışı",
    description: "Sakin bir ritimle atan sakura pembesi.",
    priceCredits: 280,
    value: "heartbeat",
  },
  {
    id: "frame_snowfall",
    kind: "avatar_frame",
    title: "Kar Yağışı",
    description: "Soğuk mavi bir parıltıyla nefes alır.",
    priceCredits: 260,
    value: "snowfall",
  },
  {
    id: "frame_thunder",
    kind: "avatar_frame",
    title: "Şimşek",
    description: "Aralıklarla çakan sarı-mor bir enerji.",
    priceCredits: 380,
    value: "thunder",
  },
  {
    id: "frame_pulse",
    kind: "avatar_frame",
    title: "Nabız",
    description: "Vurgu renginle atan minimal bir halka.",
    priceCredits: 240,
    value: "pulse",
  },

  /* ---- Hareketli profil bannerları ---- */
  {
    id: "banner_aurora",
    kind: "profile_banner",
    title: "Aurora Perdesi",
    description: "Yavaşça kayan yeşil-mor ışık perdesi.",
    priceCredits: 260,
    value: "banner_aurora",
  },
  {
    id: "banner_sunset_wave",
    kind: "profile_banner",
    title: "Gün Batımı Dalgası",
    description: "Turuncu-pembe dalgaların sürekli aktığı bir kapak.",
    priceCredits: 220,
    value: "banner_sunset_wave",
  },
  {
    id: "banner_cyber_grid",
    kind: "profile_banner",
    title: "Siber Izgara",
    description: "Neon çizgilerin kaydığı retro-fütüristik zemin.",
    priceCredits: 240,
    value: "banner_cyber_grid",
  },
  {
    id: "banner_sakura_wind",
    kind: "profile_banner",
    title: "Sakura Rüzgârı",
    description: "Pembe yaprakların süzüldüğü yumuşak bir banner.",
    priceCredits: 200,
    value: "banner_sakura_wind",
  },
  {
    id: "banner_starry_night",
    kind: "profile_banner",
    title: "Yıldızlı Gece",
    description: "Derin lacivertte parıldayan yıldız tozu.",
    priceCredits: 280,
    value: "banner_starry_night",
  },
  {
    id: "banner_ember",
    kind: "profile_banner",
    title: "Kor Ateşi",
    description: "Koyu zeminde yavaşça parlayan korlar.",
    priceCredits: 220,
    value: "banner_ember",
  },

  /* ---- Market avatarları ---- */
  {
    id: "avatar_gojou",
    kind: "avatar",
    title: "Satoru Gojou",
    description: "En çok favorilenen karakterlerden biri.",
    priceCredits: 180,
    value: "/avatars/127691.webp",
  },
  {
    id: "avatar_frieren",
    kind: "avatar",
    title: "Frieren",
    description: "Sakin ve zarif bir elf büyücü.",
    priceCredits: 180,
    value: "/avatars/176754.webp",
  },
  {
    id: "avatar_maomao",
    kind: "avatar",
    title: "Maomao",
    description: "Sarayın en keskin gözü.",
    priceCredits: 160,
    value: "/avatars/126824.webp",
  },
  {
    id: "avatar_gojo_dark",
    kind: "avatar",
    title: "Levi Ackerman",
    description: "İnsanlığın en güçlü askeri.",
    priceCredits: 180,
    value: "/avatars/45627.webp",
  },
  {
    id: "avatar_violet",
    kind: "avatar",
    title: "Violet Evergarden",
    description: "Mektupları kelimelere döken otomaton.",
    priceCredits: 170,
    value: "/avatars/90169.png",
  },
  {
    id: "avatar_anya",
    kind: "avatar",
    title: "Anya Forger",
    description: "Dünyanın en tatlı telepatı.",
    priceCredits: 170,
    value: "/avatars/138100.png",
  },
  {
    id: "avatar_power",
    kind: "avatar",
    title: "Power",
    description: "Kan şeytanı, gürültünün vücut bulmuş hâli.",
    priceCredits: 170,
    value: "/avatars/137079.png",
  },
  {
    id: "avatar_makima",
    kind: "avatar",
    title: "Makima",
    description: "Kontrol şeytanı; sakin ama tehlikeli.",
    priceCredits: 200,
    value: "/avatars/137080.webp",
  },
];

export function getMarketItem(id: string): MarketItemDefinition | null {
  return MARKET_ITEMS.find((item) => item.id === id) ?? null;
}

export type PurchaseError = "not_found" | "already_owned" | "insufficient_credits";

/** Satın alma isteğinin geçerli olup olmadığını (bakiyeyle birlikte) kontrol eder. Uygulama sunucudadır. */
export function planPurchase(
  itemId: string,
  balanceCredits: number,
  alreadyOwned: boolean,
): Result<MarketItemDefinition, PurchaseError> {
  const item = getMarketItem(itemId);
  if (!item) return fail("not_found");
  if (alreadyOwned) return fail("already_owned");
  if (balanceCredits < item.priceCredits) return fail("insufficient_credits");
  return ok(item);
}
