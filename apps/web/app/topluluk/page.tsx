import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Bookmark, MessagesSquare } from "lucide-react";
import { CommunitySidebar } from "@/components/community/CommunitySidebar";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { EmptyState, Page } from "@/components/ui/kit";
import { listTimeline, listTrends, type TimelineSort } from "@/lib/community/posts";
import { countUnreadNotifications } from "@/lib/community/notifications";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getSessionUser();
  const initialSort: TimelineSort = user ? "for-you" : "trending";
  const [timeline, trends, unreadNotifications] = await Promise.all([
    listTimeline({ viewerId: user?.id ?? null, sort: initialSort }).catch(() => null),
    listTrends().catch(() => []),
    user ? countUnreadNotifications(user.id).catch(() => 0) : Promise.resolve(0),
  ]);

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <section className="relative overflow-hidden rounded-surface border border-border bg-card p-4 shadow-surface sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-primary/12 blur-3xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="kicker">Topluluk</p>
            <h1 className="mt-1.5 font-secondary text-[1.7rem] font-bold leading-tight tracking-[-0.035em] sm:text-[2rem]">
              Akış
            </h1>
            <p className="mt-1 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
              Gündem, yorumlar ve alıntılar. Paylaşmak için giriş yeterli.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {unreadNotifications > 0 ? (
              <Link
                href="/bildirimler"
                className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-primary/10 px-3 text-[0.8125rem] font-semibold text-primary ring-1 ring-primary/25 transition-colors hover:bg-primary/15"
              >
                <Bell className="size-4" aria-hidden="true" />
                <span className="tabular-nums">{unreadNotifications}</span>
                yeni
              </Link>
            ) : null}
            <Link
              href="/topluluk/kaydedilenler"
              className="press inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Bookmark className="size-4" aria-hidden="true" />
              Kaydedilenler
            </Link>
          </div>
        </div>

        {trends.length > 0 ? (
          <div className="no-scrollbar relative mt-4 flex gap-1.5 overflow-x-auto pb-0.5" aria-label="Gündem etiketleri">
            {trends.map((trend) => (
              <Link key={trend.tag} href={`/topluluk/etiket/${encodeURIComponent(trend.tag)}`} className="chip">
                #{trend.tag}
                <span className="text-xs tabular-nums text-muted-foreground">{trend.count}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </section>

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
              icon={MessagesSquare}
              title="Akış şu an yüklenemedi"
              description="Bağlantı sorunu olabilir. Sayfayı yenilediğinde yeniden denenecek."
              className="bg-card"
            />
          )}
        </div>
        <CommunitySidebar trends={trends} />
      </div>
    </Page>
  );
}
