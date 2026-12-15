import Link from "next/link";
import { ArrowUpRight, BookOpen, Flag, Megaphone, Newspaper, Rocket, Sparkles } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminBadge, AdminCard, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "İçerik" };
export const dynamic = "force-dynamic";

export default async function AdminContentHubPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  const links = [
    can("catalog.edit") ? { href: "/moderasyon/katalog", label: "Katalog", text: "Anime kayıtları, kapaklar, özetler ve toplu içe aktarma", icon: BookOpen, tone: "primary" as const } : null,
    can("blog.publish") ? { href: "/moderasyon/blog", label: "Blog", text: "Taslak yaz, düzenle ve yayınla", icon: Newspaper, tone: "sky" as const } : null,
    can("flags.edit") || can("settings.manage") ? { href: "/moderasyon/duyurular", label: "Duyurular & popup", text: "Üst şerit duyuruları ve açılış popup'ları", icon: Megaphone, tone: "warning" as const } : null,
    can("releases.publish") ? { href: "/moderasyon/surumler", label: "Sürümler", text: "Yeni sürüm yayınla ve notları duyur", icon: Rocket, tone: "success" as const } : null,
    can("flags.edit") ? { href: "/moderasyon/bayraklar", label: "Özellik bayrakları", text: "Bakım modu ve acil aç/kapat anahtarları", icon: Flag, tone: "violet" as const } : null,
    can("catalog.edit") ? { href: "/moderasyon/kaynaklar", label: "Kaynak bulucu", text: "Bölümleri tara ve oynatıcı kaynaklarını dene", icon: Sparkles, tone: "primary" as const } : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  if (links.length === 0) {
    return <AdminEmpty icon={BookOpen} title="Bu bölüm için yetkin yok" description="İçerik yönetimi izni gerekiyor." />;
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={BookOpen}
        eyebrow="İçerik"
        title="İçerik merkezi"
        description="Katalog, blog, duyurular ve sürümler. Her araç kendi iznine göre açılır."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {links.map((item) => (
          <Link key={item.href} href={item.href} className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-primary/30 hover:bg-secondary/20">
            <span className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <item.icon className="size-4" aria-hidden="true" />
              </span>
              <ArrowUpRight className="size-4 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-bold">{item.label}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{item.text}</span>
            </span>
          </Link>
        ))}
      </div>
      <AdminCard title="İpucu" description="İçerik değişiklikleri anında yayına girer." icon={Sparkles}>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Katalog düzenlemeleri ve blog yayınları denetim günlüğüne yazılır. Bir değişikliği geri almak için ilgili kaydı yeniden düzenleyebilirsin; silinen katalog kayıtları geri alınamaz.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <AdminBadge tone="primary">Anında yayın</AdminBadge>
          <AdminBadge tone="success">Denetim kaydı</AdminBadge>
          <AdminBadge>İzinle korunur</AdminBadge>
        </div>
      </AdminCard>
    </div>
  );
}
