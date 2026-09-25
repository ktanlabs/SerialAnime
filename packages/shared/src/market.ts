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
