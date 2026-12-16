import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Eye,
  MessageSquare,
  MessagesSquare,
  Star,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminBadge, AdminCard, AdminEmpty, AdminMeter, AdminPageHeader, StatCard } from "@/components/admin/AdminUI";
import { getAnalyticsOverview } from "@/lib/admin/analytics";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRealtimeStatus } from "@/lib/community/realtime/status";
import { cn } from "@/lib/core/cn";

export const metadata = { title: "Analitik" };
export const dynamic = "force-dynamic";

const SERIES = [
  { key: "users", label: "Yeni üye", className: "bg-primary" },
  { key: "posts", label: "Gönderi", className: "bg-sky-500" },
  { key: "watched", label: "İzleme", className: "bg-emerald-500" },
] as const;

export default async function AdminAnalyticsPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "analytics.view")) {
    return <AdminEmpty icon={BarChart3} title="Bu bölüm için yetkin yok" description="Analitik verilerini görmek için analitik izni gerekir." />;
  }

  const [data, realtimeStatus] = await Promise.all([getAnalyticsOverview(), getRealtimeStatus()]);
  const maxDaily = Math.max(1, ...data.days.flatMap((day) => [day.users, day.posts, day.watched]));
  const completionRate = data.watchRecords > 0 ? Math.round((data.completedEpisodes / data.watchRecords) * 100) : 0;
  const realtimeLabel = realtimeStatus === "online" ? "Çevrimiçi" : realtimeStatus === "offline" ? "Erişilemiyor" : "Yapılandırılmamış";

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <AdminPageHeader
        icon={BarChart3}
        eyebrow="Genel"
        title="Analitik"
        description="Büyüme, etkileşim ve izleme verileri. Son 14 günün hareketi ve topluluğun en çok ilgi gösterdiği içerikler."
        actions={
          <Link
            href="/moderasyon"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold shadow-sm transition hover:bg-accent"
          >
            Kontrol merkezi
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Toplam üye" value={data.users} hint={`Son 7 günde +${data.newUsers7d} · son 30 günde +${data.newUsers30d}`} icon={Users} tone="sky" />
        <StatCard label="Aktif izleyici" value={data.activeViewers7d} hint="Son 7 günde izleme kaydı olan üye" icon={Eye} tone="success" />
        <StatCard label="Yeni gönderi" value={data.posts7d} hint={`Son 7 günde ${data.comments7d} yorum`} icon={MessagesSquare} tone="violet" />
        <StatCard label="Tamamlanan bölüm" value={completionRate} hint={`${data.completedEpisodes.toLocaleString("tr-TR")} / ${data.watchRecords.toLocaleString("tr-TR")} kayıt · %${completionRate}`} icon={Activity} tone="warning" />
      </div>

      <AdminCard
        title="Son 14 gün"
        description="Günlük yeni üye, gönderi ve izleme hareketi. Çubuk yüksekliği en yüksek değere göre ölçeklenir."
        icon={TrendingUp}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {SERIES.map((series) => (
              <span key={series.key} className="inline-flex items-center gap-1.5 text-[0.68rem] font-semibold text-muted-foreground">
                <span className={cn("size-2 rounded-full", series.className)} aria-hidden="true" />
                {series.label}
              </span>
            ))}
          </div>
        }
      >
        <div className="flex items-end gap-2 overflow-x-auto pb-1 sm:gap-3">
          {data.days.map((day) => (
            <div key={day.date} className="flex min-w-[1.5rem] flex-1 flex-col items-center gap-1.5">
              <div className="flex h-28 w-full items-end justify-center gap-0.5" title={`${day.label}: ${day.users} üye, ${day.posts} gönderi, ${day.watched} izleme`}>
                {SERIES.map((series) => {
                  const value = day[series.key];
                  const height = value > 0 ? Math.max(4, Math.round((value / maxDaily) * 100)) : 2;
                  return (
                    <span
                      key={series.key}
                      className={cn("w-full max-w-[0.5rem] rounded-t-md transition-[height]", value > 0 ? series.className : "bg-muted", series.className === "bg-primary" ? "" : "opacity-80")}
                      style={{ height: `${height}%` }}
                      aria-hidden="true"
                    />
                  );
                })}
              </div>
              <span className="whitespace-nowrap text-[0.58rem] font-medium text-muted-foreground">{day.label}</span>
            </div>
          ))}
        </div>
      </AdminCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <AdminCard
          title="En çok izlenen animeler"
          description="İzleme kaydı sayısına göre ilk sekiz yapım"
          icon={BookOpen}
          padded={false}
        >
          {data.topAnime.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Henüz izleme kaydı yok.</p>
          ) : (
            <ol className="divide-y divide-border/70">
              {data.topAnime.map((item, index) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="w-5 shrink-0 text-xs font-bold tabular-nums text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                  {item.coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- küçük kapak önizlemesi
                    <img src={item.coverUrl} alt="" className="h-12 w-9 shrink-0 rounded-lg object-cover ring-1 ring-border" />
                  ) : (
                    <span className="grid h-12 w-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                      <BookOpen className="size-3.5" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{item.title}</span>
                    <span className="block truncate text-[0.68rem] text-muted-foreground">/anime/{item.slug}</span>
                  </span>
                  <AdminBadge tone="primary">{item.views.toLocaleString("tr-TR")} izleme</AdminBadge>
                </li>
              ))}
            </ol>
          )}
        </AdminCard>

        <AdminCard title="Öne çıkan gönderiler" description="Beğeni sayısına göre topluluğun öne çıkardıkları" icon={TrendingUp} padded={false}>
          {data.topPosts.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Henüz gönderi yok.</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {data.topPosts.map((post) => (
                <li key={post.id} className="flex items-start gap-3 px-4 py-2.5 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <Link href={`/topluluk/gonderi/${post.id}`} className="line-clamp-2 text-sm leading-relaxed hover:text-primary">
                      {post.body || "Yeniden paylaşım"}
                    </Link>
                    <span className="mt-0.5 block text-[0.68rem] text-muted-foreground">@{post.username ?? "?"}</span>
                  </span>
                  <AdminBadge tone="sky">{post.likes} beğeni</AdminBadge>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <AdminCard title="Topluluk oranı" description="Son 7 günün içerik dengesi" icon={MessageSquare}>
          <ul className="flex flex-col gap-4">
            {[
              { label: "Gönderi", value: data.posts7d, icon: MessagesSquare, tone: "sky" as const },
              { label: "Yorum", value: data.comments7d, icon: MessageSquare, tone: "violet" as const },
              { label: "İnceleme", value: data.recentReviews.length, icon: Star, tone: "warning" as const },
            ].map((item) => (
              <li key={item.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold">
                    <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    {item.label}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{item.value.toLocaleString("tr-TR")}</span>
                </div>
                <AdminMeter value={item.value} max={Math.max(1, data.posts7d, data.comments7d, data.recentReviews.length)} tone={item.tone} />
              </li>
            ))}
          </ul>
          <dl className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-secondary/40 p-3 text-xs">
            <div>
              <dt className="text-muted-foreground">Katalog</dt>
              <dd className="mt-0.5 text-sm font-bold tabular-nums">{data.anime.toLocaleString("tr-TR")} anime</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Etkin yaptırım</dt>
              <dd className="mt-0.5 text-sm font-bold tabular-nums">{data.activeSanctions}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Gerçek zamanlı</dt>
              <dd className="mt-0.5 text-sm font-bold">{realtimeLabel}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">İzleme kaydı</dt>
              <dd className="mt-0.5 text-sm font-bold tabular-nums">{data.watchRecords.toLocaleString("tr-TR")}</dd>
            </div>
          </dl>
        </AdminCard>

        <AdminCard title="Yeni üyeler" description="Son kayıtlar" icon={UserPlus} padded={false}>
          {data.recentUsers.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Kayıt yok.</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {data.recentUsers.map((row, index) => (
                <li key={`${row.username ?? row.name}-${index}`} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-[0.68rem] font-bold uppercase text-primary">
                    {(row.username ?? row.name).slice(0, 2)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{row.name}</span>
                    <span className="block truncate text-[0.68rem] text-muted-foreground">{row.username ? `@${row.username}` : "kullanıcı adı yok"}</span>
                  </span>
                  <span className="shrink-0 text-[0.68rem] text-muted-foreground">
                    {new Date(row.createdAt).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard title="Son incelemeler" description="Topluluktan gelen puan ve yorumlar" icon={Star} padded={false}>
          {data.recentReviews.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Henüz inceleme yok.</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {data.recentReviews.map((review) => (
                <li key={review.id} className="px-4 py-2.5 sm:px-5">
                  <div className="flex items-center gap-2">
                    <Link href={`/anime/${review.slug}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-primary">
                      {review.title}
                    </Link>
                    <AdminBadge tone="warning">{review.score}/10</AdminBadge>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{review.body}</p>
                  <p className="mt-0.5 text-[0.65rem] text-muted-foreground/80">@{review.username ?? "?"}</p>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
