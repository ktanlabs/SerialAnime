import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { FEATURES, MODERATION_ENTRY_PERMISSIONS, hasAnyPermission, hasPermission, type Permission } from "@serialanime/shared";
import { AdminShell, type AdminNavGroup } from "@/components/admin/AdminShell";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getAdminCounters } from "@/lib/admin/overview";
import { adminButtonClass } from "@/components/admin/AdminUI";

export const metadata: Metadata = { title: "Yönetim", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Yönetim çatısı: tek giriş kapısı + izne göre filtrelenmiş gezinti. Her sayfa ve API kendi
 * iznini ayrıca zorlar; buradaki liste yalnızca kullanıcının görebileceği araçları gösterir.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const canEnter = user !== null && hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS);

  if (!canEnter) {
    return (
      <main className="dotted-bg grid min-h-dvh place-items-center bg-background px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-float">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-[0.68rem] font-bold uppercase tracking-[0.18em] text-primary">Yönetim Merkezi</p>
          <h1 className="mt-1.5 text-xl font-bold tracking-[-0.03em]">Bu sayfaya erişim yetkin yok</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Yönetim araçları yalnızca yetkili rollere açıktır. Yetkiye ihtiyacın varsa bir yöneticiyle iletişime geç.
          </p>
          <Link href="/" className={`${adminButtonClass("secondary")} mt-5`}>
            Ana sayfaya dön
          </Link>
        </div>
      </main>
    );
  }

  const can = (permission: Permission) => hasPermission(permissions, permission);
  const counters = await getAdminCounters();
  const moderationBadge = (counters.openReports ?? 0) + (counters.openDmca ?? 0) + (counters.openBugs ?? 0);
  const canContentHub =
    can("catalog.edit") || can("blog.publish") || can("flags.edit") || can("settings.manage") || can("releases.publish");
  const canUsers = can("users.warn") || can("users.mute") || can("users.ban") || can("users.manage") || can("roles.manage");

  const groups: AdminNavGroup[] = [
    {
      label: "Genel",
      items: [
        { href: "/moderasyon", label: "Kontrol merkezi", icon: "overview", description: "Sayaçlar, bekleyen işler ve son etkinlik" },
        ...(can("analytics.view")
          ? [{ href: "/moderasyon/analitik", label: "Analitik", icon: "analytics" as const, description: "Büyüme, etkileşim ve izleme verileri" }]
          : []),
        ...(canContentHub
          ? [{ href: "/moderasyon/icerik", label: "İçerik merkezi", icon: "content" as const, description: "Katalog, blog, duyuru ve sürüm kısayolları" }]
          : []),
        ...(can("settings.manage")
          ? [{ href: "/moderasyon/ayarlar", label: "Site ayarları", icon: "settings" as const, description: "Kimlik, bakım mesajı ve topluluk metinleri" }]
          : []),
      ],
    },
    {
      label: "Topluluk",
      items: [
        ...(can("reports.review") || can("dmca.review") || can("bugs.review")
          ? [{ href: "/moderasyon/raporlar", label: "Raporlar & talepler", icon: "reports" as const, description: "Topluluk raporları, DMCA ve hata kayıtları", badge: moderationBadge }]
          : []),
        ...(can("community.moderate") || can("content.remove")
          ? [{ href: "/moderasyon/topluluk", label: "İçerik moderasyonu", icon: "community" as const, description: "Gönderi ve yorumlarda arama, gizleme, geri alma" }]
          : []),
        ...(canUsers
          ? [{ href: "/moderasyon/kullanicilar", label: "Kullanıcılar", icon: "users" as const, description: "Üyeler, yaptırımlar ve hesap işlemleri" }]
          : []),
        ...(can("users.warn") || can("users.mute") || can("users.ban") || can("users.manage")
          ? [{ href: "/moderasyon/yaptirimlar", label: "Yaptırımlar", icon: "sanctions" as const, description: "Uyarı, susturma ve yasaklama kayıtları" }]
          : []),
        ...(can("roles.manage")
          ? [{ href: "/moderasyon/roller", label: "Roller & izinler", icon: "roles" as const, description: "Rol tanımla, izin ver, ekip arkadaşı ekle" }]
          : []),
      ],
    },
    {
      label: "İçerik",
      items: [
        ...(can("catalog.edit")
          ? [
              { href: "/moderasyon/katalog", label: "Katalog", icon: "catalog" as const, description: "Anime kayıtları, kapaklar, özetler ve içe aktarma" },
              { href: "/moderasyon/kalite", label: "Katalog sağlığı", icon: "quality" as const, description: "Kapak, özet, çeviri ve afiş eksikleri" },
              { href: "/moderasyon/kaynaklar", label: "Kaynak bulucu", icon: "sources" as const, description: "Bölümleri tara ve oynatıcı kaynaklarını dene" },
              { href: "/moderasyon/oynatici", label: "Oynatıcı sağlayıcıları", icon: "providers" as const, description: "Sağlayıcı sırası, açma/kapama ve sağlık durumu" },
            ]
          : []),
        ...(can("blog.publish")
          ? [{ href: "/moderasyon/blog", label: "Blog", icon: "blog" as const, description: "Yazı taslakları, düzenleme ve yayınlama" }]
          : []),
        ...(can("flags.edit") || can("settings.manage")
          ? [{ href: "/moderasyon/duyurular", label: "Duyurular & popup", icon: "announcements" as const, description: "Üst şerit duyuruları ve açılış popup'ları" }]
          : []),
        ...(can("releases.publish")
          ? [{ href: "/moderasyon/surumler", label: "Sürümler", icon: "releases" as const, description: "Yeni sürüm yayınla ve sürüm notlarını duyur" }]
          : []),
      ],
    },
    {
      label: "Sistem",
      items: [
        ...(can("flags.edit")
          ? [{ href: "/moderasyon/bayraklar", label: "Özellik bayrakları", icon: "flags" as const, description: "Bakım modu ve acil aç/kapat anahtarları" }]
          : []),
        ...(can("xp.configure") && FEATURES.xpMarket
          ? [{ href: "/moderasyon/ekonomi", label: "Ekonomi & market", icon: "economy" as const, description: "Sakura, kozmetik hediyeleri ve satış istatistikleri" }]
          : []),
        { href: "/moderasyon/kayitlar", label: "Denetim günlüğü", icon: "audit", description: "Tüm yönetim işlemlerinin izi" },
      ],
    },
  ];

  const nonEmpty = groups.filter((group) => group.items.length > 0);

  return (
    <AdminShell
      user={{ name: user.name || user.username || "Yönetici", username: user.username, email: null }}
      groups={nonEmpty}
    >
      {children}
    </AdminShell>
  );
}
