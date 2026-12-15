import { Users } from "lucide-react";
import { hasPermission, type Permission, type SanctionType } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { UserManager } from "@/components/admin/UserManager";
import { listAdminUsers } from "@/lib/admin/users";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Kullanıcılar" };
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  const canView = can("users.warn") || can("users.mute") || can("users.ban") || can("users.manage") || can("roles.manage");
  if (!canView) {
    return <AdminEmpty icon={Users} title="Bu bölüm için yetkin yok" description="Kullanıcı yönetimi izni gerekiyor." />;
  }

  const allowedSanctionTypes: SanctionType[] = [];
  if (can("users.warn")) allowedSanctionTypes.push("warn");
  if (can("users.mute")) allowedSanctionTypes.push("mute");
  if (can("users.ban")) allowedSanctionTypes.push("temp_ban", "perma_ban");

  const users = await listAdminUsers("").catch(() => []);

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Users}
        eyebrow="Topluluk"
        title="Kullanıcılar"
        description="Üyeleri ara, rollerini gör, hesap durumunu yönet ve gerekçeli yaptırım uygula. Her işlem denetim günlüğüne yazılır."
      />
      <UserManager
        initialUsers={users}
        canManage={can("users.manage")}
        canRoles={can("roles.manage")}
        canSanction={allowedSanctionTypes.length > 0}
        allowedSanctionTypes={allowedSanctionTypes}
      />
    </div>
  );
}
