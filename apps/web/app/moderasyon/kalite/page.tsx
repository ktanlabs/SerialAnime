import Link from "next/link";
import { ArrowUpRight, BookOpen, ImageOff, Languages, LayoutTemplate, Tags, FileText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminBadge, AdminCard, AdminEmpty, AdminPageHeader, StatCard } from "@/components/admin/AdminUI";
import { QUALITY_ISSUE_LABELS, getCatalogQuality, type QualityIssueKey } from "@/lib/admin/quality";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Katalog sağlığı" };
export const dynamic = "force-dynamic";

const ISSUES: Array<{ key: QualityIssueKey; icon: LucideIcon; tone: "danger" | "warning" | "sky" | "violet" | "primary" }> = [
  { key: "cover", icon: ImageOff, tone: "danger" },
  { key: "synopsis", icon: FileText, tone: "warning" },
  { key: "translation", icon: Languages, tone: "sky" },
  { key: "banner", icon: LayoutTemplate, tone: "violet" },
  { key: "genres", icon: Tags, tone: "primary" },
];

export default async function AdminQualityPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "catalog.edit")) {
    return <AdminEmpty icon={BookOpen} title="Bu bölüm için yetkin yok" description="Katalog sağlığı raporu katalog düzenleme izni gerektirir." />;
  }

  const quality = await getCatalogQuality(80);

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={BookOpen}
        eyebrow="İçerik"
        title="Katalog sağlığı"
        description="Kapak, özet, Türkçe çeviri, afiş ve tür etiketi eksikleri. Eksikleri tamamlamak için kaydı katalog panelinde aç."
        actions={
          <Link
            href="/moderasyon/katalog"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold shadow-sm transition hover:bg-accent"
          >
            Kataloğa git
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        {ISSUES.map(({ key, icon, tone }) => (
          <StatCard key={key} label={QUALITY_ISSUE_LABELS[key]} value={quality.counts[key]} hint="Eksik kayıt sayısı" icon={icon} tone={tone} />
        ))}
      </div>

      <AdminCard
        title="İncelenecek kayıtlar"
        description={`En popüler ${quality.total} anime içinden eksikleri olanlar. Toplam ${quality.items.length} kayıt gösteriliyor.`}
        icon={BookOpen}
        padded={false}
      >
        {quality.items.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">Tüm kayıtlar tam görünüyor. Eksik yok.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {quality.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                {item.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- küçük kapak önizlemesi
                  <img src={item.coverUrl} alt="" className="h-12 w-9 shrink-0 rounded-lg object-cover ring-1 ring-border" />
                ) : (
                  <span className="grid h-12 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                    <ImageOff className="size-3.5" aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.title}</span>
                  <span className="block truncate text-[0.68rem] text-muted-foreground">/anime/{item.slug}</span>
                </span>
                <span className="flex shrink-0 flex-wrap justify-end gap-1">
                  {item.issues.map((issue) => (
                    <AdminBadge key={issue} tone={issue === "cover" || issue === "synopsis" ? "danger" : "warning"}>
                      {QUALITY_ISSUE_LABELS[issue]}
                    </AdminBadge>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  );
}
