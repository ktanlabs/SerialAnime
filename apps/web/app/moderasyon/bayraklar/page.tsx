import { ToggleLeft } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { FlagManager } from "@/components/admin/FlagManager";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Özellik bayrakları" };
export const dynamic = "force-dynamic";

export default async function AdminFlagsPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "flags.edit")) {
    return <AdminEmpty icon={ToggleLeft} title="Bu bölüm için yetkin yok" description="Bayrak yönetimi izni gerekiyor." />;
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={ToggleLeft}
        eyebrow="Sistem"
        title="Özellik bayrakları"
        description="Kod dağıtımı beklemeden bir modülü kapat veya siteyi bakıma al. Değişiklikler en geç 15 saniye içinde uygulanır."
      />
      <FlagManager />
    </div>
  );
}
