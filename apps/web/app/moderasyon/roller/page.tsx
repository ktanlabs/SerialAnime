import { KeyRound } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { RoleManager } from "@/components/admin/RoleManager";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Roller & izinler" };
export const dynamic = "force-dynamic";

export default async function AdminRolesPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "roles.manage")) {
    return <AdminEmpty icon={KeyRound} title="Bu bölüm için yetkin yok" description="Rol ve izin yönetimi için rol yönetimi izni gerekir." />;
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={KeyRound}
        eyebrow="Topluluk"
        title="Roller & izinler"
        description="Moderatör, blog yazarı, editör ve destek ekipleri için izinleri buradan belirle. Her izin sunucuda ayrıca zorlanır."
      />
      <RoleManager />
    </div>
  );
}
