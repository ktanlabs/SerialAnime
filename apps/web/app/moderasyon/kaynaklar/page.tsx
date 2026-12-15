import { Radar, TriangleAlert } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminAlert, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { SourceFinder } from "@/components/admin/SourceFinder";
import { getAdminAnime } from "@/lib/admin/anime-search";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { isFeatureEnabled } from "@/lib/system/flags";

export const metadata = { title: "Kaynak bulucu" };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ anime?: string }>;
}

export default async function AdminSourcesPage({ searchParams }: PageProps) {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "catalog.edit")) {
    return <AdminEmpty icon={Radar} title="Bu bölüm için yetkin yok" description="Kaynak taraması katalog düzenleme izni gerektirir." />;
  }

  const enabled = await isFeatureEnabled("maintenance_catalog").catch(() => true);
  const { anime } = await searchParams;
  const preselected = anime ? await getAdminAnime(Number(anime)).catch(() => null) : null;

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Radar}
        eyebrow="İçerik"
        title="Kaynak bulucu"
        description="Bir animenin bölümlerini oynatıcının çözümleyicisiyle tara; eksik kaynakları gör ve taramayı başlat."
      />
      {!enabled ? (
        <AdminAlert tone="warning" className="flex items-start gap-2">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Katalog bakım kapsamı kapalı: oynatıcı yeni kaynak istemeyebilir. Tarama yine de önbellek durumunu gösterir.
        </AdminAlert>
      ) : null}
      <SourceFinder initialAnime={preselected} />
    </div>
  );
}
