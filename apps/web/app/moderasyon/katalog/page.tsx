import { BookOpen, Database, Languages } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminCard, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { CatalogManager } from "@/components/admin/CatalogManager";
import { CatalogTable } from "@/components/admin/CatalogTable";
import { SynopsisTranslator } from "@/components/admin/SynopsisTranslator";
import { listAdminAnime } from "@/lib/admin/catalog";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Katalog" };
export const dynamic = "force-dynamic";

export default async function AdminCatalogPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "catalog.edit")) {
    return <AdminEmpty icon={BookOpen} title="Bu bölüm için yetkin yok" description="Katalog düzenleme izni gerekiyor." />;
  }

  const items = await listAdminAnime({ filter: "all" }).catch(() => []);

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={BookOpen}
        eyebrow="İçerik"
        title="Katalog"
        description="Anime kayıtlarını düzenle, eksik kapak ve özetleri tamamla, AniList'ten toplu içe aktarma yap."
      />
      <CatalogTable initialItems={items} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:items-start">
        <AdminCard title="Toplu içe aktarma" description="AniList arşivini içe aktar, kapak ve künye verilerini doldur." icon={Database}>
          <CatalogManager />
        </AdminCard>
        <AdminCard title="Türkçe özet çevirisi" description="İngilizce özeti Türkçeye çevir; detay sayfasında bu metin gösterilir." icon={Languages}>
          <SynopsisTranslator />
        </AdminCard>
      </div>
    </div>
  );
}
