import type { AgeBracket } from "./age";

/**
 * Modül 18 — Yaş kapısı: 18+ içerik erişiminin TEK karar noktası.
 *
 * Kural: yalnızca yetişkin (18+) VE 18+ içeriği ayarlardan bilinçli olarak açmış kullanıcı görür.
 * Anonim ziyaretçi ve yaşı bilinmeyen hesap görmez. Katalog, arama, öneri, takvim, Wrapped,
 * sitemap ve doğrudan URL sorguları bu fonksiyondan geçmek ZORUNDADIR (CSS ile gizleme yetmez).
 */
export interface ContentViewer {
  ageBracket: AgeBracket | "unknown";
  adultContentEnabled: boolean;
  /** Safe Mode: ecchi türündeki başlıkları katalog ve önerilerden çıkarır. */
  safeMode?: boolean;
}

export function canViewAdultContent(viewer: ContentViewer | null): boolean {
  if (!viewer) return false;
  return viewer.ageBracket === "adult" && viewer.adultContentEnabled;
}

export interface ContentFilter {
  /** `false` ise sorgu `isAdult = false` koşulunu eklemelidir. */
  includeAdult: boolean;
  /** `true` ise sorgu Ecchi türünü dışlamalıdır. */
  excludeEcchi: boolean;
}

export function contentFilterFor(viewer: ContentViewer | null): ContentFilter {
  return { includeAdult: canViewAdultContent(viewer), excludeEcchi: Boolean(viewer?.safeMode) };
}

/** Bir kaydın bu izleyiciye gösterilip gösterilmeyeceği (tekil kayıt / doğrudan URL kontrolü). */
export function canViewItem(viewer: ContentViewer | null, item: { isAdult: boolean }): boolean {
  return !item.isAdult || canViewAdultContent(viewer);
}
