import { FEATURES } from "@serialanime/shared";

/**
 * Gezinme yapılandırması — tek kaynak.
 * Not: "Keşfet" sayfası/bölümü YOK. Trend içerik Ana Sayfa'dadır; arama üst çubuktadır.
 */

export type TabIcon = "home" | "community" | "messages" | "profile" | "settings";

export interface TabItem {
  href: string;
  label: string;
  icon: TabIcon;
}

export const TAB_ITEMS: readonly TabItem[] = [
  { href: "/", label: "Ana Sayfa", icon: "home" },
  { href: "/topluluk", label: "Topluluk", icon: "community" },
  { href: "/mesajlar", label: "Mesajlar", icon: "messages" },
  { href: "/profil", label: "Profil", icon: "profile" },
  { href: "/ayarlar", label: "Ayarlar", icon: "settings" },
];

/** Bu yolların ALTINDA üst ve alt çubuk gizlenir (sohbet ekranı, oynatıcı, TV görünümü). */
export const HIDE_CHROME_PREFIXES = ["/mesajlar/", "/izle/", "/tv"] as const;

/** Bu sayfalar (ve alt yolları) tam ekran, çubuksuz açılır: giriş/kayıt akışları. */
export const AUTH_ROUTES = [
  "/giris",
  "/kayit",
  "/sifremi-unuttum",
  "/sifre-sifirla",
  "/hesabi-tamamla",
  "/esle",
] as const;

export function shouldHideChrome(pathname: string): boolean {
  if (HIDE_CHROME_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  return AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export interface PlannedPage {
  title: string;
  description: string;
  /** Yol haritasındaki faz numarası (README / starter prompt Bölüm 16). */
  phase: number;
}

/** Henüz geliştirilmemiş ama menüde yer alan sayfalar. Bilinmeyen slug → 404. */
export const PLANNED_PAGES: Record<string, PlannedPage> = {
  blog: {
    title: "Blog ve Haberler",
    description: "SerialAnime'den haberler ve yazılar.",
    phase: 7,
  },
};

export interface MenuLink {
  href: string;
  label: string;
}

export interface MenuGroup {
  title: string;
  items: readonly MenuLink[];
}

export const MEGA_MENU_GROUPS: readonly MenuGroup[] = [
  {
    title: "Anime",
    items: [
      { href: "/takvim", label: "Yayın Takvimi" },
      { href: "/listelerim", label: "Listelerim" },
    ],
  },
  {
    title: "Kazan ve kişiselleştir",
    items: [
      { href: "/gorevler", label: "Görevler" },
      { href: "/liderlik", label: "Liderlik Tablosu" },
      ...(FEATURES.xpMarket ? [{ href: "/market", label: "XP Market" }] : []),
      { href: "/davet", label: "Arkadaş Davet Et" },
      { href: "/wrapped", label: "Wrapped" },
    ],
  },
  {
    title: "SerialAnime",
    items: [
      { href: "/tv", label: "TV görünümü" },
      { href: "/uygulama-indir", label: "Uygulamayı İndir" },
      { href: "/blog", label: "Blog ve Haberler" },
      { href: "/surum-notlari", label: "Sürüm Notları" },
    ],
  },
  {
    title: "Yardım ve yasal",
    items: [
      { href: "/hata-bildir", label: "Hata Bildir" },
      { href: "/dmca", label: "Telif Hakkı ve DMCA" },
      { href: "/gizlilik", label: "Gizlilik Politikası" },
      { href: "/sartlar", label: "Kullanım Şartları" },
      { href: "/topluluk-kurallari", label: "Topluluk Kuralları" },
      { href: "/cerezler", label: "Çerez Politikası" },
    ],
  },
];
