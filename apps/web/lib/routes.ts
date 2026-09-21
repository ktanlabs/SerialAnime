/**
 * Gezinme yapılandırması — tek kaynak.
 * Not: "Keşfet" sayfası/bölümü YOK. Trend içerik Ana Sayfa'dadır; arama üst çubuktadır.
 */

export type TabIcon = "home" | "community" | "profile" | "settings";

export interface TabItem {
  href: string;
  label: string;
  icon: TabIcon;
}

export const TAB_ITEMS: readonly TabItem[] = [
  { href: "/", label: "Ana Sayfa", icon: "home" },
  { href: "/topluluk", label: "Topluluk", icon: "community" },
  { href: "/profil", label: "Profil", icon: "profile" },
  { href: "/ayarlar", label: "Ayarlar", icon: "settings" },
];

/** Bu yolların ALTINDA üst ve alt çubuk gizlenir (sohbet ekranı, oynatıcı). */
export const HIDE_CHROME_PREFIXES = ["/mesajlar/", "/izle/"] as const;

/** Bu sayfalar (ve alt yolları) tam ekran, çubuksuz açılır: giriş/kayıt akışları. */
export const AUTH_ROUTES = ["/giris", "/kayit", "/sifremi-unuttum", "/sifre-sifirla"] as const;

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
  gorevler: {
    title: "Görevler",
    description: "Günlük, haftalık ve sezonluk görevler.",
    phase: 6,
  },
  market: {
    title: "XP Market",
    description: "Avatar çerçeveleri, profil temaları ve daha fazlası.",
    phase: 6,
  },
  davet: {
    title: "Arkadaş Davet Et",
    description: "Arkadaşlarını davet et, özel rozet ve ekstra XP kazan.",
    phase: 6,
  },
  blog: {
    title: "Blog ve Haberler",
    description: "Ktanime'den haberler ve yazılar.",
    phase: 7,
  },
  "surum-notlari": {
    title: "Sürüm Notları",
    description: "Yayınlanan güncellemeler ve değişiklikler.",
    phase: 7,
  },
  "hata-bildir": {
    title: "Hata Bildir",
    description: "Karşılaştığın sorunu bize ilet.",
    phase: 1,
  },
  dmca: {
    title: "Telif Hakkı ve DMCA",
    description: "Telif hakkı içerik kaldırma talebi.",
    phase: 1,
  },
  gizlilik: {
    title: "Gizlilik Politikası",
    description: "Verilerini nasıl işlediğimiz.",
    phase: 1,
  },
  sartlar: {
    title: "Kullanım Şartları",
    description: "Ktanime'yi kullanırken geçerli kurallar.",
    phase: 1,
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
      { href: "/market", label: "XP Market" },
      { href: "/davet", label: "Arkadaş Davet Et" },
    ],
  },
  {
    title: "Ktanime",
    items: [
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
    ],
  },
];
