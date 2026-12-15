import { Settings } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { SettingsManager } from "@/components/admin/SettingsManager";
import { ADMIN_SETTINGS, getAdminSettings } from "@/lib/admin/settings";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Site ayarları" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "settings.manage")) {
    return <AdminEmpty icon={Settings} title="Bu bölüm için yetkin yok" description="Site ayarlarını düzenlemek için ayar yönetimi izni gerekir." />;
  }

  const settings = await getAdminSettings();

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Settings}
        eyebrow="Sistem"
        title="Site ayarları"
        description="Sitenin kimliği, bakım mesajı, topluluk karşılaması ve oynatıcı varsayılanları buradan yönetilir."
      />
      <SettingsManager definitions={ADMIN_SETTINGS.map((def) => ({ ...def }))} initial={settings} />
    </div>
  );
}
