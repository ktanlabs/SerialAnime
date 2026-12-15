import { Newspaper } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { BlogManager } from "@/components/admin/BlogManager";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Blog" };
export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "blog.publish")) {
    return <AdminEmpty icon={Newspaper} title="Bu bölüm için yetkin yok" description="Blog yazmak ve yayınlamak için blog izni gerekir." />;
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Newspaper}
        eyebrow="İçerik"
        title="Blog"
        description="Taslak yaz, düzenle ve yayınla. Yayınlanan yazılar blog dizininde görünür; her işlem denetim günlüğüne yazılır."
      />
      <BlogManager />
    </div>
  );
}
