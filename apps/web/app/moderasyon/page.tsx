import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bug,
  Database,
  FileWarning,
  Gauge,
  ImageOff,
  MessageSquare,
  Newspaper,
  Rocket,
  ShieldAlert,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminSection } from "@/components/admin/AdminSection";
import { Badge } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getAdminCounters } from "@/lib/admin/overview";
import { getRealtimeStatus } from "@/lib/community/realtime/status";
import { cn } from "@/lib/core/cn";
import { listAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
}: {
  icon: LucideIcon;
  label: string;
  value: number | null;
  hint?: string;
  tone?: "neutral" | "warn" | "success";
}) {
  return (
    <div className="flex flex-col gap-1 p-4">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5 text-primary" aria-hidden="true" />
        {label}
      </dt>
      <dd
        className={cn(
          "text-2xl font-bold tabular-nums tracking-[-0.02em]",
          tone === "warn" && "text-destructive",
          tone === "success" && "text-success",
        )}
      >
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
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full",
          tone === "warn" ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground",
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

function QuickAction({ href, icon: Icon, label, text }: { href: string; icon: LucideIcon; label: string; text: string }) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 rounded-control border bg-card p-3 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-control bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);
  const counters = await getAdminCounters();
  const realtimeStatus = await getRealtimeStatus();

  const canReports = can("reports.review");
  const canDmca = can("dmca.review");
  const canBugs = can("bugs.review");
  const canUsers = can("users.warn") || can("users.mute") || can("users.ban") || can("roles.manage");
  const canCatalog = can("catalog.edit");
  const canContent = canCatalog || can("flags.edit") || can("blog.publish") || can("releases.publish");
  const canEconomy = can("xp.configure");

  const recent = await listAuditLog(6).catch(() => []);

  const healthOk = counters.anime !== null && counters.users !== null;

  return (
    <div className="flex flex-col gap-4">
      {/* Sistem sağlık bandı */}
      <AdminSection
        title="Sistem durumu"
        description="Temel bileşenlerin anlık durumu."
        icon={Activity}
        padded={false}
      >
        <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          <div className="flex items-center gap-2 bg-card p-3">
            <span className={cn("size-2.5 rounded-full", healthOk ? "bg-success" : "bg-destructive")} aria-hidden="true" />
            <span className="text-xs font-semibold">Veritabanı</span>
            <span className="ml-auto text-xs text-muted-foreground">{healthOk ? "çevrimiçi" : "sorun"}</span>
          </div>
          <div className="flex items-center gap-2 bg-card p-3">
            <span className="size-2.5 rounded-full bg-success" aria-hidden="true" />
            <span className="text-xs font-semibold">API</span>
            <span className="ml-auto text-xs text-muted-foreground">aktif</span>
          </div>
          <div className="flex items-center gap-2 bg-card p-3">
            <span
              className={cn(
                "size-2.5 rounded-full",
                realtimeStatus === "online" && "bg-success",
                realtimeStatus === "offline" && "bg-destructive",
                realtimeStatus === "disabled" && "bg-muted-foreground/40",
              )}
              aria-hidden="true"
            />
            <span className="text-xs font-semibold">Gerçek zamanlı</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {realtimeStatus === "online"
                ? "çevrimiçi"
                : realtimeStatus === "offline"
                  ? "erişilemiyor"
                  : "yapılandırılmamış"}
            </span>
          </div>
          <div className="flex items-center gap-2 bg-card p-3">
            <span className="size-2.5 rounded-full bg-primary" aria-hidden="true" />
            <span className="text-xs font-semibold">Yönetici</span>
            <span className="ml-auto truncate text-xs text-muted-foreground">{user?.username ?? "—"}</span>
          </div>
        </div>
      </AdminSection>

      {/* Genel sayaçlar */}
      <dl className="hairline-grid grid-cols-2 lg:grid-cols-4">
        <StatTile icon={Database} label="Anime kaydı" value={counters.anime} />
        <StatTile icon={MessageSquare} label="Gönderi" value={counters.posts} hint={counters.newPosts7d !== null ? `+${counters.newPosts7d} son 7 gün` : undefined} />
        <StatTile icon={Users} label="Üye" value={counters.users} hint={counters.newUsers7d !== null ? `+${counters.newUsers7d} son 7 gün` : undefined} />
        <StatTile icon={ImageOff} label="Kapak bekleyen" value={counters.missingCovers} hint={canCatalog ? "Katalogdan doldurulabilir" : undefined} tone={counters.missingCovers ? "warn" : "success"} />
      </dl>

      <dl className="hairline-grid grid-cols-2 lg:grid-cols-4">
        <StatTile icon={MessageSquare} label="Yorum" value={counters.comments} />
        <StatTile icon={Sparkles} label="İnceleme" value={counters.reviews} />
        <StatTile icon={Database} label="Özel liste" value={counters.lists} />
        <StatTile icon={AlertTriangle} label="Açık hata" value={counters.openBugs} tone={counters.openBugs ? "warn" : "success"} />
      </dl>

      {/* Bekleyen işler */}
      {canReports || canDmca || canBugs ? (
        <AdminSection title="Bekleyen işler" description="Sıraya giren talepler — bölüm sayfasında işlenir." padded={false} icon={ShieldAlert}>
          <div className="divide-y divide-border">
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

      {/* Bölümler */}
      <AdminSection title="Bölümler" description="Yetkine göre açılan araç grupları." padded={false} icon={Database}>
        <div className="grid gap-2 p-3 sm:grid-cols-2">
          {[
            canReports || canDmca || canBugs
              ? { href: "/moderasyon/raporlar", label: "Raporlar & talepler", text: "Topluluk bildirimleri, DMCA ve hata kayıtları" }
              : null,
            canUsers
              ? { href: "/moderasyon/kullanicilar", label: "Kullanıcılar & roller", text: "Yaptırımlar, susturma ve rol atamaları" }
              : null,
            canCatalog
              ? { href: "/moderasyon/kaynaklar", label: "Kaynak bulucu", text: "Anime ara, bölüm aralığını tara, eksik kaynakları gör" }
              : null,
            canContent
              ? { href: "/moderasyon/icerik", label: "İçerik & katalog", text: "Katalog doldurma, popup, bayraklar, sürümler" }
              : null,
            canEconomy
              ? { href: "/moderasyon/ekonomi", label: "Ekonomi & market", text: "Kredi, market, hediye ve istatistikler" }
              : null,
            { href: "/moderasyon/kayitlar", label: "Denetim günlüğü", text: "Son yönetim işlemlerinin kaydı" },
          ]
            .filter((item): item is { href: string; label: string; text: string } => item !== null)
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-control border bg-card p-3 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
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

      {/* Hızlı işlemler */}
      <AdminSection title="Hızlı işlemler" description="En sık kullanılan yönetim adımları." icon={Wand2} padded={false}>
        <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-3">
          {canCatalog ? <QuickAction href="/moderasyon/kaynaklar" icon={Database} label="Kaynak tara" text="Eksik kaynakları bul" /> : null}
          {canContent ? <QuickAction href="/moderasyon/icerik" icon={Rocket} label="Sürüm yayınla" text="Yeni güncelleme duyur" /> : null}
          {canUsers ? <QuickAction href="/moderasyon/kullanicilar" icon={Users} label="Kullanıcı ara" text="Yaptırım ve roller" /> : null}
          {canReports ? <QuickAction href="/moderasyon/raporlar" icon={ShieldAlert} label="Raporları işle" text="Bekleyen bildirimler" /> : null}
          {canEconomy ? <QuickAction href="/moderasyon/ekonomi" icon={Sparkles} label="Kredi ver" text="Hediye ve grant" /> : null}
          <QuickAction href="/moderasyon/kayitlar" icon={Gauge} label="Denetim günlüğü" text="Son işlemler" />
        </div>
      </AdminSection>

      {/* Son etkinlik */}
      {recent.length > 0 ? (
        <AdminSection title="Son etkinlik" description="Yönetim panelinde yapılan son işlemler." icon={Activity} padded={false}>
          <ul className="divide-y divide-border">
            {recent.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground">
                  <Activity className="size-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">@{entry.actorUsername ?? "?"}</span>
                  <span className="text-muted-foreground"> · {entry.action}</span>
                  {entry.targetType ? <span className="text-muted-foreground"> · {entry.targetType}#{entry.targetId}</span> : null}
                </span>
                <span className="shrink-0 text-muted-foreground">{new Date(entry.createdAt).toLocaleString("tr-TR")}</span>
              </li>
            ))}
          </ul>
        </AdminSection>
      ) : null}
    </div>
  );
}
