import type { Metadata } from "next";
import { CommunitySidebar } from "@/components/community/CommunitySidebar";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { listTimeline, listTrends } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getSessionUser();
  const [timeline, trends] = await Promise.all([
    listTimeline({ viewerId: user?.id ?? null }),
    listTrends().catch(() => []),
  ]);

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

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
