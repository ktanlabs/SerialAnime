import { fail, ok, type Result } from "./result";

export const MARKET_ITEM_KINDS = ["avatar_frame", "profile_gradient", "name_effect", "badge_showcase_slot"] as const;
export type MarketItemKind = (typeof MARKET_ITEM_KINDS)[number];

export const MARKET_ITEM_KIND_LABELS: Record<MarketItemKind, string> = {
  avatar_frame: "Avatar çerçevesi",
  profile_gradient: "Profil gradyanı",
  name_effect: "İsim efekti",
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
