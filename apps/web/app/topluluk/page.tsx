import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Bookmark, Users } from "lucide-react";
import { CommunitySidebar } from "@/components/community/CommunitySidebar";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { listTimeline, listTrends, type TimelineSort } from "@/lib/community/posts";
import { countUnreadNotifications } from "@/lib/community/notifications";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getSessionUser();
  // Açılış sekmesi izleyiciye bağlı: girişliye kişisel akış, misafire trend.
  const initialSort: TimelineSort = user ? "for-you" : "trending";
  // Akış okunamazsa sayfayı düşürmek yerine açıklayıcı bir durum göster.
  const [timeline, trends, unreadNotifications] = await Promise.all([
    listTimeline({ viewerId: user?.id ?? null, sort: initialSort }).catch(() => null),
    listTrends().catch(() => []),
    // Okunmamış sayısı akışın kendi başlığında görünür: bildirim için üst çubuğa gitmek gerekmez.
    user ? countUnreadNotifications(user.id).catch(() => 0) : Promise.resolve(0),
  ]);

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <section className="relative overflow-hidden rounded-surface border bg-card p-4 shadow-surface sm:p-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/12 blur-2xl"
        />
        <PageHeader
        eyebrow="Topluluk"
        title="Akış"
        description="Gündem, yorumlar ve alıntılar. Paylaşmak için giriş yeterli."
        actions={
          <div className="flex items-center gap-1.5">
            {unreadNotifications > 0 ? (
              <Link
                href="/bildirimler"
                className="press inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary/10 px-3 text-[0.82rem] font-semibold text-primary ring-1 ring-primary/25 transition-colors hover:bg-primary/15"
              >
                <Bell className="size-4" aria-hidden="true" />
                <span className="tabular-nums">{unreadNotifications}</span>
                yeni bildirim
              </Link>
            ) : null}
            <Link
              href="/topluluk/kaydedilenler"
              className="press inline-flex h-9 items-center gap-1.5 rounded-control border bg-card px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Bookmark className="size-4" aria-hidden="true" />
              Kaydedilenler
            </Link>
          </div>
        }
        />
      </section>

      {/* Mobil: gündem etiketleri akışın üstünde kayar. Masaüstünde aynı liste yan panelde. */}
      {trends.length > 0 ? (
        <div className="lg:hidden">
          <p className="kicker mb-2">Gündem · son 3 gün</p>
          <div className="rail gap-2" aria-label="Gündem etiketleri">
            {trends.map((trend) => (
              <Link
                key={trend.tag}
                href={`/topluluk/etiket/${encodeURIComponent(trend.tag)}`}
                              className="chip"
            >
                #{trend.tag}
                <span className="text-xs tabular-nums text-muted-foreground">{trend.count}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
        <div className="min-w-0">
          {timeline ? (
            <Timeline
              initial={timeline}
              viewer={viewer}
              header={false}
              initialSort={initialSort}
              emptyText="Akış şu an sessiz. İlk gönderiyi sen paylaş."
            />
          ) : (
            <EmptyState
              icon={Users}
              title="Akış şu an yüklenemedi"
              description="Bağlantı sorunu olabilir. Sayfayı yenilediğinde yeniden denenecek."
              className="bg-card"
            />
          )}
        </div>
        <aside className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]" aria-label="Topluluk yan paneli">
          <CommunitySidebar trends={trends} />
        </aside>
      </div>
    </Page>
  );
}
