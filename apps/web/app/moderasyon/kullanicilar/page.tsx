import { Gavel, Users } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminSection } from "@/components/admin/AdminSection";
import { RoleManager } from "@/components/admin/RoleManager";
import { SanctionForm } from "@/components/admin/SanctionForm";
import { EmptyState } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** Kullanıcılar: yaptırımlar (uyarı/susturma/yasak) ve rol atamaları. */
export default async function AdminUsersPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  const canSanction = can("users.warn") || can("users.mute") || can("users.ban");
  const canRoles = can("roles.manage");

  if (!canSanction && !canRoles) {
    return <EmptyState icon={Users} title="Bu bölüm için yetkin yok" description="Kullanıcı yönetimi izni gerekiyor." />;
  }

  return (
    <div className="flex flex-col gap-4">
      {canSanction ? (
        <AdminSection
          icon={Gavel}
          title="Yaptırım uygula"
          description="Uyarı, susturma ve yasaklama; her işlem gerekçesiyle denetim günlüğüne yazılır."
        >
          <SanctionForm />
        </AdminSection>
      ) : null}

      {canRoles ? (
        <AdminSection icon={Users} title="Roller & izinler" description="Rol oluştur, izin ver, kullanıcıya rol ata.">
          <RoleManager />
        </AdminSection>
      ) : null}
    </div>
  );
}
