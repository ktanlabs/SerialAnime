import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Users } from "lucide-react";
import { CommunitySidebar } from "@/components/community/CommunitySidebar";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { listTimeline, listTrends } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

const savedLink = (
  <Link
    href="/topluluk/kaydedilenler"
    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-fg"
  >
    <Bookmark className="size-3.5" aria-hidden="true" />
    Kaydedilenler
  </Link>
);

export default async function CommunityPage() {
  const user = await getSessionUser();
  // Akış okunamazsa sayfayı düşürmek yerine açıklayıcı bir durum göster.
  const [timeline, trends] = await Promise.all([
    listTimeline({ viewerId: user?.id ?? null }).catch(() => null),
    listTrends().catch(() => []),
  ]);

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <div className="flex flex-col gap-4 py-4 sm:gap-5 sm:py-5">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {timeline ? (
          <Timeline
            initial={timeline}
            viewer={viewer}
            eyebrow="Topluluk"
            title="Akış"
            subtitle="Herkese açık — gündem, yorumlar ve alıntılar"
            emptyText="Akış şu an sessiz. İlk gönderiyi sen paylaş."
            action={savedLink}
          />
        ) : (
          <section className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
            <header className="border-b border-line px-4 py-3 sm:px-5">
              <p className="eyebrow flex items-center gap-2">
                <span className="h-px w-5 shrink-0 bg-accent" aria-hidden="true" />
                Topluluk
              </p>
              <h1 className="font-display text-xl font-bold tracking-tight">Akış</h1>
            </header>
            <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent">
                <Users className="size-5" aria-hidden="true" />
              </span>
              <p className="font-semibold">Akış şu an yüklenemedi</p>
              <p className="max-w-sm text-sm text-muted">Bağlantı sorunu olabilir. Sayfayı yenilediğinde yeniden denenecek.</p>
            </div>
          </section>
        )}
        <CommunitySidebar trends={trends} />
      </div>
    </div>
  );
}
