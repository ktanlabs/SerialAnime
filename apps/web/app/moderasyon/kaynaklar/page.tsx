import { Radar, TriangleAlert } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { SourceFinder } from "@/components/admin/SourceFinder";
import { Callout, EmptyState } from "@/components/ui/kit";
import { getAdminAnime } from "@/lib/admin/anime-search";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { isFeatureEnabled } from "@/lib/system/flags";

export const metadata = { title: "Kaynak bulucu" };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ anime?: string }>;
}

/**
 * Kaynak bulucu — kendi sekmesi.
 *
 * Katalog ve moderasyon araçlarından ayrıdır: buradaki tek iş, bir animenin bölümlerini
 * oynatıcının çözümleyicisiyle taramak. `?anime=<id>` ile doğrudan bir animenin sayfasından
 * gelindiğinde seçim hazır gelir (kaynak penceresi "bu anime için tarama" bağlantısı kullanır).
 */
export default async function AdminSourcesPage({ searchParams }: PageProps) {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = hasPermission(permissions, "catalog.edit");
  const enabled = await isFeatureEnabled("maintenance_catalog").catch(() => true);
  const { anime } = await searchParams;

  if (!can) {
    return <EmptyState icon={Radar} title="Bu bölüm için yetkin yok" description="Kaynak taraması katalog düzenleme izni gerektirir." />;
  }

  const preselected = anime ? await getAdminAnime(Number(anime)).catch(() => null) : null;

  return (
    <div className="flex flex-col gap-4">
      {!enabled ? (
        <Callout icon={TriangleAlert} tone="info">
          Katalog bakım kapsamı kapalı: oynatıcı yeni kaynak istemeyebilir. Tarama yine de önbellek durumunu gösterir.
        </Callout>
      ) : null}
      <SourceFinder initialAnime={preselected} />
    </div>
  );
}
