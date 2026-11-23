import Link from "next/link";
import { ArrowUpRight, Bug, Database, FileWarning, ImageOff, MessageSquare, ShieldAlert, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminSection } from "@/components/admin/AdminSection";
import { Badge } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getAdminCounters } from "@/lib/admin/overview";
import { cn } from "@/lib/core/cn";

export const dynamic = "force-dynamic";

/** Sayaç bloğu: kutu değil, tek kılavuz çizgisiyle ayrılmış yüzey (diğer panolarla aynı ritim). */
function Tile({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: number | null; hint?: string }) {
  return (
    <div className="flex flex-col gap-1 p-4">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5 text-primary" aria-hidden="true" />
        {label}
      </dt>
      <dd className="text-2xl font-semibold tabular-nums tracking-[-0.02em]">
        {value === null ? "—" : value.toLocaleString("tr-TR")}
      </dd>
      {hint ? <dd className="text-xs text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

function QueueRow({
  href,
  icon: Icon,
  label,
  count,
  tone = "neutral",
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  count: number | null;
  tone?: "neutral" | "warn";
}) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full",
          tone === "warn" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</span>
      {count === null ? (
        <Badge>—</Badge>
      ) : count > 0 ? (
        <Badge tone={tone === "warn" ? "danger" : "accent"}>{count} bekliyor</Badge>
      ) : (
        <Badge tone="success">temiz</Badge>
      )}
      <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}

/** Genel bakış: sayaçlar, bekleyen işler ve bölümlere kısayollar. */
export default async function AdminOverviewPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);
  const counters = await getAdminCounters();

  const canReports = can("reports.review");
  const canDmca = can("dmca.review");
  const canBugs = can("bugs.review");

  return (
    <div className="flex flex-col gap-4">
      <dl className="hairline-grid grid-cols-2 lg:grid-cols-4">
        <Tile icon={Database} label="Anime kaydı" value={counters.anime} />
        <Tile icon={MessageSquare} label="Gönderi" value={counters.posts} />
        <Tile icon={Users} label="Üye" value={counters.users} />
        <Tile
          icon={ImageOff}
          label="Kapak bekleyen"
          value={counters.missingCovers}
          hint={can("catalog.edit") ? "Katalog bölümünden doldurulabilir" : undefined}
        />
      </dl>

      {canReports || canDmca || canBugs ? (
        <AdminSection title="Bekleyen işler" description="Sıraya giren talepler — bölüm sayfasında işlenir." padded={false} icon={ShieldAlert}>
          <div className="divide-y divide-border/60">
            {canReports ? (
              <QueueRow href="/moderasyon/raporlar" icon={ShieldAlert} label="Topluluk raporları" count={counters.openReports} tone="warn" />
            ) : null}
            {canDmca ? (
              <QueueRow href="/moderasyon/raporlar" icon={FileWarning} label="DMCA talepleri" count={counters.openDmca} tone="warn" />
            ) : null}
            {canBugs ? <QueueRow href="/moderasyon/raporlar" icon={Bug} label="Hata bildirimleri" count={counters.openBugs} /> : null}
          </div>
        </AdminSection>
      ) : null}

      <AdminSection title="Bölümler" description="Yetkine göre açılan araç grupları." padded={false} icon={Database}>
        <div className="grid gap-2 p-3 sm:grid-cols-2">
          {[
            canReports || canDmca || canBugs
              ? { href: "/moderasyon/raporlar", label: "Raporlar & talepler", text: "Topluluk bildirimleri, DMCA ve hata kayıtları" }
              : null,
            can("users.warn") || can("users.mute") || can("users.ban") || can("roles.manage")
              ? { href: "/moderasyon/kullanicilar", label: "Kullanıcılar & roller", text: "Yaptırımlar, susturma ve rol atamaları" }
              : null,
            can("catalog.edit")
              ? { href: "/moderasyon/kaynaklar", label: "Kaynak bulucu", text: "Anime ara, bölüm aralığını tara, eksik kaynakları gör" }
              : null,
            can("catalog.edit") || can("flags.edit") || can("blog.publish") || can("releases.publish")
              ? { href: "/moderasyon/icerik", label: "İçerik & katalog", text: "Katalog doldurma, popup, bayraklar, sürümler" }
              : null,
            { href: "/moderasyon/kayitlar", label: "Denetim günlüğü", text: "Son yönetim işlemlerinin kaydı" },
          ]
            .filter((item): item is { href: string; label: string; text: string } => item !== null)
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-xl bg-muted/40 p-3 ring-1 ring-foreground/8 transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{item.label}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{item.text}</span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
              </Link>
            ))}
        </div>
      </AdminSection>
    </div>
  );
}
