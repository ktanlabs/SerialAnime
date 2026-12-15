/**
 * İzin tabanlı RBAC (Modül 16). İzinler sabit bir liste; ROLLER ise admin panelinden
 * oluşturulabilen, izin listelerinin adlandırılmış birleşimleridir (bkz. `packages/db/schema/rbac.ts`
 * — roller DB'de, izinler burada kod içinde sabit).
 */
export const PERMISSIONS = [
  "analytics.view",
  "reports.review",
  "content.remove",
  "community.moderate",
  "users.warn",
  "users.mute",
  "users.ban",
  "users.manage",
  "roles.manage",
  "blog.publish",
  "catalog.edit",
  "releases.publish",
  "flags.edit",
  "settings.manage",
  "xp.configure",
  "dmca.review",
  "bugs.review",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && (PERMISSIONS as readonly string[]).includes(value);
}

/** Panel izin matrisi: izinler alan adına göre gruplanır; etiketler tek kaynaktan gelir. */
export interface PermissionGroupDefinition {
  id: string;
  label: string;
  description: string;
  permissions: readonly { id: Permission; label: string; description: string }[];
}

export const PERMISSION_GROUPS: readonly PermissionGroupDefinition[] = [
  {
    id: "community",
    label: "Topluluk & moderasyon",
    description: "Raporlar, gönderiler ve yorumlar üzerindeki günlük moderasyon işleri.",
    permissions: [
      { id: "reports.review", label: "Raporları incele", description: "Topluluk raporlarını görür ve karara bağlar." },
      { id: "content.remove", label: "İçerik kaldır", description: "Raporlanan gönderi ve yorumları kaldırabilir." },
      { id: "community.moderate", label: "İçerik moderasyonu", description: "Gönderi ve yorum havuzunda arama yapar, gizler veya geri alır." },
      { id: "bugs.review", label: "Hata bildirimleri", description: "Kullanıcıların teknik hata bildirimlerini işler." },
    ],
  },
  {
    id: "users",
    label: "Kullanıcılar",
    description: "Üyeler üzerindeki yaptırımlar, hesap işlemleri ve yetkilendirme.",
    permissions: [
      { id: "users.warn", label: "Uyarı ver", description: "Kullanıcılara uyarı kaydı ekler." },
      { id: "users.mute", label: "Sustur", description: "Kullanıcıların yeni içerik paylaşmasını engeller." },
      { id: "users.ban", label: "Yasakla", description: "Geçici veya kalıcı hesap yasağı uygular." },
      { id: "users.manage", label: "Hesap yönetimi", description: "E-postayı doğrular, hesabı dondurur/açar, yaptırımları kaldırır." },
      { id: "roles.manage", label: "Roller & izinler", description: "Rol tanımlar, izinleri düzenler ve kullanıcılara rol atar." },
    ],
  },
  {
    id: "content",
    label: "İçerik & katalog",
    description: "Anime kataloğu, blog, duyurular, popup ve sürüm yönetimi.",
    permissions: [
      { id: "catalog.edit", label: "Katalog düzenle", description: "Anime kayıtlarını düzenler, kaynak tarar ve sağlayıcıları yönetir." },
      { id: "blog.publish", label: "Blog yaz & yayınla", description: "Blog taslağı oluşturur, düzenler ve yayınlar." },
      { id: "releases.publish", label: "Sürüm yayınla", description: "Yeni uygulama sürümü duyurur." },
    ],
  },
  {
    id: "system",
    label: "Sistem & ekonomi",
    description: "Site geneli ayarlar, acil anahtarlar, ekonomi ve denetim.",
    permissions: [
      { id: "flags.edit", label: "Bayraklar & popup", description: "Özellik bayraklarını açar/kapatır, popup yönetir." },
      { id: "settings.manage", label: "Site ayarları", description: "Site kimliği, duyurular ve bakım mesajı gibi genel ayarları düzenler." },
      { id: "xp.configure", label: "Ekonomi & market", description: "Sakura yükler, kozmetik hediye eder, market istatistiklerini görür." },
      { id: "analytics.view", label: "Analitik", description: "Genel bakıştaki büyüme ve içerik istatistiklerini görür." },
    ],
  },
  {
    id: "trust",
    label: "Hukuk & telif",
    description: "Telif bildirimleri ve oynatma engelleri.",
    permissions: [
      { id: "dmca.review", label: "DMCA talepleri", description: "Telif taleplerini sonuçlandırır ve oynatma engellerini yönetir." },
    ],
  },
] as const;

export interface SystemRoleDefinition {
  id: string;
  name: string;
  description: string;
  permissions: readonly Permission[];
}

/**
 * Varsayılan (sistem) roller — silinemez, ilk kurulumda otomatik oluşturulur. Admin panelinden bunlara
 * ek olarak SERBEST izin kombinasyonlu yeni roller tanımlanabilir (bkz. `ensureDefaultRoles`).
 */
export const SYSTEM_ROLES: readonly SystemRoleDefinition[] = [
  {
    id: "kurucu",
    name: "Kurucu",
    description: "Tüm yetkiler. Rolün izinleri kısıtlanamaz.",
    permissions: PERMISSIONS,
  },
  {
    id: "admin",
    name: "Yönetici",
    description: "Panelin tamamına erişir; ekip, içerik ve ayarları yönetir.",
    permissions: PERMISSIONS,
  },
  {
    id: "moderator",
    name: "Moderatör",
    description: "Topluluk, raporlar, yaptırımlar ve telif süreçleri.",
    permissions: [
      "reports.review",
      "content.remove",
      "community.moderate",
      "users.warn",
      "users.mute",
      "users.ban",
      "dmca.review",
      "bugs.review",
      "analytics.view",
    ],
  },
  {
    id: "editor",
    name: "Editör",
    description: "Katalog düzenler, kaynakları yönetir ve topluluk içeriğine müdahale eder.",
    permissions: ["catalog.edit", "community.moderate", "analytics.view"],
  },
  {
    id: "blog_yazari",
    name: "Blog Yazarı",
    description: "Blog taslakları yazar, düzenler ve yayınlar.",
    permissions: ["blog.publish", "analytics.view"],
  },
  {
    id: "destek",
    name: "Destek Ekibi",
    description: "Hata bildirimlerini ve raporları inceler, kullanıcıları uyarır.",
    permissions: ["bugs.review", "reports.review", "users.warn", "analytics.view"],
  },
];

export function hasPermission(userPermissions: ReadonlySet<Permission>, permission: Permission): boolean {
  return userPermissions.has(permission);
}

export function hasAnyPermission(userPermissions: ReadonlySet<Permission>, permissions: readonly Permission[]): boolean {
  return permissions.some((permission) => userPermissions.has(permission));
}

/** Yönetim paneli girişi bu izinlerden en az birini gerektirir (mega menüde koşullu gösterim için). */
export const MODERATION_ENTRY_PERMISSIONS: readonly Permission[] = PERMISSIONS;
