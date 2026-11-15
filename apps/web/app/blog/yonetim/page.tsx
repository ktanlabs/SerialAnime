import type { Metadata } from "next";
import Link from "next/link";
import { hasPermission, type Permission } from "@serialanime/shared";
import { BlogManager } from "@/components/admin/BlogManager";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Blog yönetimi", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Blog Yazarı rolü için ayrı yazı ekranı (moderasyon paneline girmeden). API de `blog.publish` iznini ayrıca zorlar. */
export default async function BlogManagementPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();

  if (!user || !hasPermission(permissions, "blog.publish")) {
    return (
      <div className="flex flex-col gap-4 py-5">
        <h1 className="font-display text-3xl font-bold tracking-tight">Blog yönetimi</h1>
        <p className="text-sm text-muted-foreground">
          Bu sayfaya erişim yetkin yok.{" "}
          <Link href="/blog" className="font-semibold text-accent">
            Blog&apos;a dön
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Blog yönetimi</h1>
      <BlogManager />
    </div>
  );
}
