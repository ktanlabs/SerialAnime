import Link from "next/link";
import { ArrowUpRight, Database, Flag, Languages, Megaphone, Newspaper, Radar, Rocket, Sparkles } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminSection } from "@/components/admin/AdminSection";
import { AnnouncementManager } from "@/components/admin/AnnouncementManager";
import { PopupManager } from "@/components/admin/PopupManager";
import { CatalogManager } from "@/components/admin/CatalogManager";
import { FlagManager } from "@/components/admin/FlagManager";
import { ReleasePublisher } from "@/components/admin/ReleasePublisher";
import { SourceFinder } from "@/components/admin/SourceFinder";
import { SynopsisTranslator } from "@/components/admin/SynopsisTranslator";
import { EmptyState } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getLatestRelease } from "@/lib/system/releases";

export const dynamic = "force-dynamic";

/** İçerik & katalog: katalog doldurma, duyurular, bayraklar, blog ve sürüm yayını. */
export default async function AdminContentPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  const canPublishReleases = can("releases.publish");
  const latestRelease = canPublishReleases ? await getLatestRelease().catch(() => null) : null;

  if (!can("catalog.edit") && !can("flags.edit") && !can("blog.publish") && !canPublishReleases) {
    return <EmptyState icon={Database} title="Bu bölüm için yetkin yok" description="Katalog ya da içerik izni gerekiyor." />;
  }

  return (
    <div className="flex flex-col gap-4">
      {can("catalog.edit") ? (
        <AdminSection
          icon={Database}
          title="Katalog doldurma"
          description="Arşiv künyesini içe aktar, AniList ile kapak/özet doldur, tek kayıt ekle."
          padded={false}
        >
          <div className="p-3 sm:p-4">
            <CatalogManager />
          </div>
        </AdminSection>
      ) : null}

      {can("catalog.edit") ? (
        <AdminSection
          icon={Radar}
          title="Kaynak bulucu"
          description="Oynatıcının çözümleyicisini bölüm aralığı için tetikle ve önbellek durumunu gör."
        >
          <SourceFinder />
        </AdminSection>
      ) : null}

      {can("catalog.edit") ? (
        <AdminSection
          icon={Languages}
          title="Türkçe özet"
          description="AniList'in İngilizce özetini Türkçeye çevir; detay sayfasında bu metin gösterilir."
        >
          <SynopsisTranslator />
        </AdminSection>
      ) : null}

      {can("flags.edit") ? (
        <>
          <AdminSection icon={Megaphone} title="Duyuru çubuğu" description="Site genelinde görünen tek satırlık duyuru.">
            <AnnouncementManager />
          </AdminSection>
          <AdminSection
            icon={Sparkles}
            title="Popup yönetimi"
            description="Görselli, butonlu popup yayınla. Her kullanıcıya yalnızca bir kez gösterilir; görüldü bilgisi kalıcıdır."
          >
            <PopupManager />
          </AdminSection>
          <AdminSection icon={Flag} title="Özellik bayrakları" description="Bir modülü anında kapatmak için acil anahtarlar.">
            <FlagManager />
          </AdminSection>
        </>
      ) : null}

      {can("blog.publish") ? (
        <AdminSection icon={Newspaper} title="Blog" description="Yazı taslakları, yayın ve zamanlama." padded={false}>
          <Link href="/blog/yonetim" className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-primary hover:bg-muted/60">
            Blog yönetimine git
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </AdminSection>
      ) : null}

      {canPublishReleases ? (
        <AdminSection icon={Rocket} title="Sürüm yayınla" description="Sürüm notu ve güncelleme istemi.">
          <ReleasePublisher latestVersion={latestRelease?.version ?? null} />
        </AdminSection>
      ) : null}
    </div>
  );
}
