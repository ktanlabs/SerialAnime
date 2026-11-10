import type { Metadata } from "next";
import { CommunitySidebar } from "@/components/community/CommunitySidebar";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { listTimeline, listTrends } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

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

  if (!timeline) {
    return (
      <div className="flex items-start gap-6">
        <section className="min-w-0 flex-1">
          <header className="border-b border-line px-4 py-3 sm:px-5">
            <h1 className="font-display text-xl font-bold tracking-tight">Akış</h1>
            <p className="text-xs text-muted">Topluluğun gündemi — herkese açık</p>
          </header>
          <div className="m-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:m-5">
            <p className="font-semibold">Akış şu an yüklenemedi</p>
            <p className="mt-1 text-sm text-muted">Bağlantı sorunu olabilir. Sayfayı yenilediğinde tekrar denenecek.</p>
          </div>
        </section>
        <CommunitySidebar trends={trends} />
      </div>
    );
  }

  return (
    <div className="flex items-start gap-6">
      <Timeline
        initial={timeline}
        viewer={viewer}
        title="Akış"
        subtitle="Topluluğun gündemi — herkese açık"
        emptyText="Akış şu an sessiz. İlk gönderiyi sen paylaş."
      />
      <CommunitySidebar trends={trends} />
    </div>
  );
}
