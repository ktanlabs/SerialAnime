import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BookOpenCheck, ShieldAlert } from "lucide-react";
import { FEATURES, MODERATION_ENTRY_PERMISSIONS, hasAnyPermission, hasPermission, type Permission } from "@serialanime/shared";
import { AdminNav, type AdminNavItem } from "@/components/admin/AdminNav";
import Link from "next/link";
import { cn } from "@/lib/core/cn";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getAdminCounters } from "@/lib/admin/overview";

export const metadata: Metadata = { title: "Yönetim", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Yönetim çatısı: tek giriş kapısı + bölümlere göre gezinti. Bir bölüm yalnızca o bölümün
 * izni varsa listede görünür; bölümün kendi sayfası ve API'si izni ayrıca zorlar.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const canEnter = user !== null && hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS);

  if (!canEnter) {
    return (
      <div className="page-frame flex flex-col gap-5 py-6 sm:py-10">
        <PageHeader eyebrow="Yönetim" title="Yönetim paneli" />
        <EmptyState
          icon={ShieldAlert}
          title="Bu sayfaya erişim yetkin yok"
          description="Yönetim araçları yalnızca yetkili rollere görünür."
          action={
            <ButtonLink href="/" variant="secondary" size="sm">
              Ana sayfaya dön
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const can = (permission: Permission) => hasPermission(permissions, permission);
  const counters = await getAdminCounters();

  const moderationBadge = (counters.openReports ?? 0) + (counters.openDmca ?? 0) + (counters.openBugs ?? 0);

  const items: AdminNavItem[] = ([
    
    { href: "/moderasyon", label: "Genel bakış", icon: "overview" },
    can("catalog.edit") ? { href: "/moderasyon/kaynaklar", label: "Kaynak bulucu", icon: "sources" } : null,
    can("catalog.edit") ? { href: "/moderasyon/oynatici", label: "Oynatıcı kaynakları", icon: "providers" } : null,
    can("reports.review") || can("dmca.review") || can("bugs.review")
      ? { href: "/moderasyon/raporlar", label: "Raporlar", icon: "reports", badge: moderationBadge }
      : null,
    can("users.warn") || can("users.mute") || can("users.ban") || can("roles.manage")
      ? { href: "/moderasyon/kullanicilar", label: "Kullanıcılar", icon: "users" }
      : null,
    can("catalog.edit") || can("flags.edit") || can("blog.publish") || can("releases.publish")
      ? { href: "/moderasyon/icerik", label: "İçerik & katalog", icon: "content" }
      : null,
    can("xp.configure") && FEATURES.xpMarket ? { href: "/moderasyon/ekonomi", label: "Ekonomi & market", icon: "economy" } : null,
    { href: "/moderasyon/kayitlar", label: "Denetim günlüğü", icon: "audit" },
  ] as Array<AdminNavItem | null>).filter((item): item is AdminNavItem => item !== null);

  return (
    <div className="page-frame flex flex-col gap-6 py-6 sm:py-10">
      <PageHeader
        eyebrow="Yönetim"
        title="Yönetim paneli"
        description="Topluluk, kullanıcılar ve katalog — her araç kendi iznine göre açılır."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-control border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground shadow-surface">
            <BookOpenCheck className="size-3.5 text-primary" aria-hidden="true" />
            {user.username ?? user.name ?? "Yönetici"}
          </span>
        }
      />

      {/* Mobil: bekleyen işler tek şeritte; geniş ekranda rozetler zaten menüde. */}
      <nav aria-label="Bekleyen işler" className="lg:hidden">
        <ul className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-surface border bg-card shadow-surface">
          {([
            { label: "Rapor", value: counters.openReports },
            { label: "DMCA", value: counters.openDmca },
            { label: "Hata", value: counters.openBugs },
          ] as const).map((item) => (
            <li key={item.label}>
              <Link
                href="/moderasyon/raporlar"
                className="flex flex-col gap-0.5 px-3 py-2.5 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="text-[0.65rem] font-medium text-muted-foreground">{item.label}</span>
                <span
                  className={cn(
                    "text-lg font-semibold leading-tight tabular-nums",
                    typeof item.value === "number" && item.value > 0 && "text-destructive",
                  )}
                >
                  {typeof item.value === "number" ? item.value.toLocaleString("tr-TR") : "—"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="lg:sticky lg:top-[calc(var(--header-h)+1.25rem)]">
          <AdminNav items={items} />
        </div>
        <div className="mt-4 min-w-0 lg:mt-0">{children}</div>
      </div>
    </div>
  );
}
