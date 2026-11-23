import type { Metadata } from "next";
import { Newspaper } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { BlogManager } from "@/components/admin/BlogManager";
import { ButtonLink, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Blog yönetimi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Blog Yazarı rolü için ayrı yazı ekranı (moderasyon paneline girmeden). API de `blog.publish` iznini ayrıca zorlar. */
export default async function BlogManagementPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();

  return (
    <Page width="narrow" className="gap-5">
      <PageHeader
        eyebrow="Yayın"
        title="Blog yönetimi"
        description="Taslak yaz, düzenle ve yayınla. Yayınlanan yazılar blog dizininde görünür."
      />

      {!user || !hasPermission(permissions, "blog.publish") ? (
        <EmptyState
          icon={Newspaper}
          title="Bu sayfaya erişim yetkin yok"
          description="Yazı yayınlamak için blog izni gerekiyor."
          action={
            <ButtonLink href="/blog" variant="secondary" size="sm">
              Blog&apos;a dön
            </ButtonLink>
          }
        />
      ) : (
        <BlogManager />
      )}
    </Page>
  );
}
