import { Megaphone, Sparkles } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminCard, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { AnnouncementManager } from "@/components/admin/AnnouncementManager";
import { PopupManager } from "@/components/admin/PopupManager";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Duyurular & popup" };
export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const canAnnouncements = hasPermission(permissions, "settings.manage") || hasPermission(permissions, "flags.edit");
  const canPopups = hasPermission(permissions, "flags.edit");

  if (!canAnnouncements && !canPopups) {
    return <AdminEmpty icon={Megaphone} title="Bu bölüm için yetkin yok" description="Duyuru ve popup yönetimi için ayar ya da bayrak izni gerekir." />;
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Megaphone}
        eyebrow="İçerik"
        title="Duyurular & popup"
        description="Site üst şeridindeki duyuruları ve kullanıcı başına bir kez gösterilen açılış popup'larını yönet."
      />
      {canAnnouncements ? <AnnouncementManager /> : null}
      {canPopups ? (
        <AdminCard title="Açılış popup'ları" description="Görselli, butonlu popup yayınla; kaç kişinin gördüğünü izle." icon={Sparkles}>
          <PopupManager />
        </AdminCard>
      ) : null}
    </div>
  );
}
