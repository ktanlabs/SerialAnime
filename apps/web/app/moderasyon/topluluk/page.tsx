import { MessagesSquare } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { CommunityModeration } from "@/components/admin/CommunityModeration";
import { getCommunityModerationCounts, listAdminCommunityContent } from "@/lib/admin/community";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "İçerik moderasyonu" };
export const dynamic = "force-dynamic";

export default async function AdminCommunityPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "community.moderate") && !hasPermission(permissions, "content.remove")) {
    return <AdminEmpty icon={MessagesSquare} title="Bu bölüm için yetkin yok" description="İçerik moderasyonu izni gerekiyor." />;
  }

  const [items, counts] = await Promise.all([
    listAdminCommunityContent({ type: "all", status: "all" }).catch(() => []),
    getCommunityModerationCounts().catch(() => ({ posts: 0, comments: 0, removedPosts: 0, removedComments: 0 })),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={MessagesSquare}
        eyebrow="Topluluk"
        title="İçerik moderasyonu"
        description="Gönderi ve yorum havuzunda ara, kaldır veya geri al. Kaldırma yumuşaktır; içerik silinmez ve karar denetim günlüğüne yazılır."
      />
      <CommunityModeration initialItems={items} counts={counts} />
    </div>
  );
}
