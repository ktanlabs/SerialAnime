import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Bug,
  CheckCircle2,
  Coins,
  FileClock,
  FileWarning,
  Flag,
  MessageSquare,
  MessagesSquare,
  Newspaper,
  Radar,
  Rocket,
  Settings,
  ShieldAlert,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminAlert, AdminBadge, AdminCard, AdminMeter, AdminPageHeader, StatCard } from "@/components/admin/AdminUI";
import { getAdminCounters } from "@/lib/admin/overview";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRealtimeStatus } from "@/lib/community/realtime/status";
import { cn } from "@/lib/core/cn";
import { listAuditLog } from "@/lib/moderation/audit";

export const dynamic = "force-dynamic";

function QueueRow({
  href,
  icon: Icon,
  label,
  description,
  count,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  description: string;
  count: number | null;
}) {
  const urgent = typeof count === "number" && count > 0;
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40 focus-visible:bg-secondary/40 focus-visible:outline-none sm:px-5"
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          urgent ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{description}</span>
      </span>
      {count === null ? (
        <AdminBadge>—</AdminBadge>
      ) : urgent ? (
        <AdminBadge tone="danger">{count} bekliyor</AdminBadge>
      ) : (
        <AdminBadge tone="success">temiz</AdminBadge>
      )}
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  text,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 transition hover:border-primary/30 hover:bg-secondary/30 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{label}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
      </span>
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);
  const counters = await getAdminCounters();
  const realtimeStatus = await getRealtimeStatus();
  const recent = await listAuditLog(8).catch(() => []);

  const canReports = can("reports.review");
  const canDmca = can("dmca.review");
  const canBugs = can("bugs.review");
  const canCommunity = can("community.moderate") || can("content.remove");
  const canUsers = can("users.warn") || can("users.mute") || can("users.ban") || can("users.manage");
  const canRoles = can("roles.manage");
  const canCatalog = can("catalog.edit");
  const canEconomy = can("xp.configure");
  const canSettings = can("settings.manage");
  const canFlags = can("flags.edit");
  const canBlog = can("blog.publish");
  const canReleases = can("releases.publish");
  const canAnalytics = can("analytics.view");
  const canSanctions = can("users.warn") || can("users.mute") || can("users.ban") || can("users.manage");

  const openTotal = (counters.openReports ?? 0) + (counters.openDmca ?? 0) + (counters.openBugs ?? 0);
  const healthOk = counters.anime !== null && counters.users !== null;
  const contentMix = [
    { label: "Gönderi", value: counters.posts ?? 0, icon: MessagesSquare, tone: "sky" as const },
    { label: "Yorum", value: counters.comments ?? 0, icon: MessageSquare, tone: "violet" as const },
    { label: "İnceleme", value: counters.reviews ?? 0, icon: Star, tone: "warning" as const },
    { label: "Özel liste", value: counters.lists ?? 0, icon: BookOpen, tone: "success" as const },
  ];
  const mixMax = Math.max(1, ...contentMix.map((item) => item.value));

  const quickActions: Array<{ href: string; icon: LucideIcon; label: string; text: string }> = [];
  if (canAnalytics) quickActions.push({ href: "/moderasyon/analitik", icon: TrendingUp, label: "Analitiği aç", text: "Büyüme ve izleme verileri" });
  if (canReports) quickActions.push({ href: "/moderasyon/raporlar", icon: ShieldAlert, label: "Raporları işle", text: `${counters.openReports ?? 0} bekleyen bildirim` });
  if (canCommunity) quickActions.push({ href: "/moderasyon/topluluk", icon: MessagesSquare, label: "İçeriği tara", text: "Gönderi ve yorum havuzu" });
  if (canCatalog) quickActions.push({ href: "/moderasyon/katalog", icon: BookOpen, label: "Kataloğu düzenle", text: `${counters.missingCovers ?? 0} kapak bekliyor` });
  if (canUsers) quickActions.push({ href: "/moderasyon/kullanicilar", icon: Users, label: "Kullanıcı bul", text: "Yaptırım ve hesap işlemleri" });
  if (canSanctions) quickActions.push({ href: "/moderasyon/yaptirimlar", icon: Activity, label: "Yaptırımlar", text: "Uyarı, susturma ve yasak kayıtları" });
  if (canSettings) quickActions.push({ href: "/moderasyon/ayarlar", icon: Settings, label: "Site ayarları", text: "Kimlik ve metinleri düzenle" });
  if (canFlags) quickActions.push({ href: "/moderasyon/bayraklar", icon: Flag, label: "Acil anahtarlar", text: "Bakım modu ve bayraklar" });
  if (canBlog) quickActions.push({ href: "/moderasyon/blog", icon: Newspaper, label: "Blog yazısı yaz", text: "Taslak oluştur ve yayınla" });
  if (canReleases) quickActions.push({ href: "/moderasyon/surumler", icon: Rocket, label: "Sürüm yayınla", text: "Güncelleme notlarını duyur" });
  if (canEconomy) quickActions.push({ href: "/moderasyon/ekonomi", icon: Coins, label: "Sakura ver", text: "Hediye ve ekonomi özeti" });

  const realtimeLabel =
    realtimeStatus === "online" ? "Çevrimiçi" : realtimeStatus === "offline" ? "Erişilemiyor" : "Yapılandırılmamış";

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        eyebrow="Kontrol merkezi"
        title={`Hoş geldin, ${user?.username ?? user?.name ?? "yönetici"}`}
        description="Sitenin nabzı, bekleyen işler ve yetkili olduğun tüm araçlar tek ekranda."
        icon={Activity}
        actions={
          canSettings ? (
            <Link href="/moderasyon/ayarlar" className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold shadow-sm transition hover:bg-accent">
              <Settings className="size-4" aria-hidden="true" />
              Site ayarları
            </Link>
          ) : null
        }
      />

      {!healthOk ? (
        <AdminAlert tone="danger">Veritabanına şu an ulaşılamıyor. Sayaçlar geçici olarak boş görünebilir.</AdminAlert>
      ) : null}

      {/* Ana sayaçlar */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Toplam üye"
          value={counters.users}
          hint={counters.newUsers7d !== null ? `Son 7 günde +${counters.newUsers7d}` : undefined}
          icon={Users}
          tone="sky"
          href={canUsers ? "/moderasyon/kullanicilar" : undefined}
        />
        <StatCard
          label="Katalogdaki anime"
          value={counters.anime}
          hint={counters.missingCovers ? `${counters.missingCovers} kayıtta kapak eksik` : "Tüm kapaklar tamam"}
          icon={BookOpen}
          tone="violet"
          href={canCatalog ? "/moderasyon/katalog" : undefined}
        />
        <StatCard
          label="Topluluk gönderisi"
          value={counters.posts}
          hint={counters.newPosts7d !== null ? `Son 7 günde +${counters.newPosts7d}` : undefined}
          icon={MessagesSquare}
          tone="success"
          href={canCommunity ? "/moderasyon/topluluk" : undefined}
        />
        <StatCard
          label="Açık iş"
          value={openTotal}
          hint={openTotal > 0 ? "Rapor, DMCA ve hata bildirimleri" : "Bekleyen iş yok, her şey temiz"}
          icon={openTotal > 0 ? AlertTriangle : CheckCircle2}
          tone={openTotal > 0 ? "danger" : "success"}
          href={canReports || canDmca || canBugs ? "/moderasyon/raporlar" : undefined}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Bekleyen işler */}
        {canReports || canDmca || canBugs ? (
          <AdminCard title="Bekleyen işler" description="Karar bekleyen kuyruklar; satıra tıklayarak ilgili araca git." icon={ShieldAlert} padded={false}>
            <div className="divide-y divide-border/70">
              {canReports ? (
                <QueueRow
                  href="/moderasyon/raporlar"
                  icon={ShieldAlert}
                  label="Topluluk raporları"
                  description="Kullanıcıların bildirdiği gönderi, yorum ve hesaplar"
                  count={counters.openReports}
                />
              ) : null}
              {canDmca ? (
                <QueueRow
                  href="/moderasyon/raporlar"
                  icon={FileWarning}
                  label="DMCA talepleri"
                  description="Telif bildirimleri ve karşı bildirim süreçleri"
                  count={counters.openDmca}
                />
              ) : null}
              {canBugs ? (
                <QueueRow
                  href="/moderasyon/raporlar"
                  icon={Bug}
                  label="Hata bildirimleri"
                  description="Kullanıcıların gönderdiği teknik sorunlar"
                  count={counters.openBugs}
                />
              ) : null}
            </div>
          </AdminCard>
        ) : null}

        {/* Sistem durumu */}
        <AdminCard title="Sistem durumu" description="Temel bileşenlerin anlık görünümü" icon={Activity} padded={false}>
          <ul className="divide-y divide-border/70">
            {[
              {
                label: "Veritabanı",
                value: healthOk ? "Çevrimiçi" : "Sorun",
                ok: healthOk,
                tone: healthOk ? "text-emerald-600 dark:text-emerald-400" : "text-destructive",
                dot: healthOk ? "bg-emerald-500" : "bg-destructive",
              },
              {
                label: "Uygulama API'si",
                value: "Aktif",
                ok: true,
                tone: "text-emerald-600 dark:text-emerald-400",
                dot: "bg-emerald-500",
              },
              {
                label: "Gerçek zamanlı katman",
                value: realtimeLabel,
                ok: realtimeStatus === "online",
                tone: realtimeStatus === "online" ? "text-emerald-600 dark:text-emerald-400" : realtimeStatus === "offline" ? "text-destructive" : "text-muted-foreground",
                dot: realtimeStatus === "online" ? "bg-emerald-500" : realtimeStatus === "offline" ? "bg-destructive" : "bg-muted-foreground/40",
              },
            ].map((item) => (
              <li key={item.label} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className={cn("relative flex size-2.5 shrink-0 rounded-full", item.dot)}>
                  <span className={cn("absolute inset-0 rounded-full opacity-40", item.ok && "animate-ping", item.dot)} />
                </span>
                <span className="text-sm font-semibold">{item.label}</span>
                <span className={cn("ml-auto text-xs font-semibold", item.tone)}>{item.value}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-border/70 bg-secondary/25 px-4 py-2.5 text-[0.7rem] text-muted-foreground sm:px-5">
            Yönetim oturumu: <span className="font-semibold text-foreground">{user?.username ?? user?.name}</span>
          </div>
        </AdminCard>
      </div>

      {/* İçerik dağılımı + hızlı işlemler */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <AdminCard title="İçerik dağılımı" description="Topluluk içeriklerinin toplam hacmi" icon={TrendingUp}>
          <ul className="flex flex-col gap-4">
            {contentMix.map((item) => (
              <li key={item.label}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    {item.label}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{item.value.toLocaleString("tr-TR")}</span>
                </div>
                <AdminMeter value={item.value} max={mixMax} tone={item.tone} />
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-1.5 rounded-xl bg-secondary/40 px-3 py-2 text-[0.72rem] text-muted-foreground">
            <Sparkles className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Çubuklar en yüksek değere göre oranlanır.
          </p>
        </AdminCard>

        {quickActions.length > 0 ? (
          <AdminCard title="Hızlı işlemler" description="Yetkine göre en sık kullanılan yönetim adımları" icon={Sparkles}>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {quickActions.map((action) => (
                <QuickAction key={action.href} {...action} />
              ))}
            </div>
          </AdminCard>
        ) : null}
      </div>

      {/* Son etkinlik */}
      <AdminCard
        title="Son yönetim işlemleri"
        description="Panelde yapılan son değişiklikler denetim günlüğünden gelir"
        icon={FileClock}
        padded={false}
        action={
          <Link href="/moderasyon/kayitlar" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            Tümünü gör
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      >
        {recent.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">Henüz yönetim işlemi kaydı yok.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {recent.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 px-4 py-2.5 text-xs sm:px-5">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                  <Activity className="size-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">@{entry.actorUsername ?? "?"}</span>
                  <span className="font-mono text-muted-foreground"> · {entry.action}</span>
                  {entry.targetType ? <span className="text-muted-foreground"> · {entry.targetType}#{entry.targetId}</span> : null}
                </span>
                <span className="shrink-0 text-muted-foreground">{new Date(entry.createdAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      {/* Bölüm kısayolları */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/moderasyon/kayitlar", label: "Denetim günlüğü", icon: FileClock, text: "Tüm işlemlerin izi" },
          canCatalog ? { href: "/moderasyon/kalite", label: "Katalog sağlığı", icon: BookOpen, text: "Kapak, özet ve afiş eksikleri" } : null,
          canRoles ? { href: "/moderasyon/roller", label: "Roller & izinler", icon: Users, text: "Ekip yetkilerini düzenle" } : null,
          canCatalog ? { href: "/moderasyon/kaynaklar", label: "Kaynak bulucu", icon: Radar, text: "Bölüm kaynaklarını tara" } : null,
          { href: "/blog", label: "Blogu gör", icon: Newspaper, text: "Yayındaki yazılar" },
        ]
          .filter((item): item is { href: string; label: string; icon: LucideIcon; text: string } => item !== null)
          .map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-primary/30"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground transition group-hover:bg-primary/10 group-hover:text-primary">
                <item.icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{item.label}</span>
                <span className="block truncate text-xs text-muted-foreground">{item.text}</span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
            </Link>
          ))}
      </div>
    </div>
  );
}
