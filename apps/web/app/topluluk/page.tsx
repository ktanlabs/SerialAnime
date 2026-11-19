import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Users } from "lucide-react";
import { CommunitySidebar } from "@/components/community/CommunitySidebar";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { listTimeline, listTrends, type TimelineSort } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Topluluk" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const user = await getSessionUser();
  // Açılış sekmesi izleyiciye bağlı: girişliye kişisel akış, misafire trend.
  const initialSort: TimelineSort = user ? "for-you" : "trending";
  // Akış okunamazsa sayfayı düşürmek yerine açıklayıcı bir durum göster.
  const [timeline, trends] = await Promise.all([
    listTimeline({ viewerId: user?.id ?? null, sort: initialSort }).catch(() => null),
    listTrends().catch(() => []),
  ]);

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Topluluk"
        title="Akış"
        description="Herkese açık: gündem, yorumlar ve alıntılar. Gönderi paylaşmak için giriş yeterli."
        actions={
          <Link
            href="/topluluk/kaydedilenler"
            className="press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition-colors hover:border-input hover:text-foreground"
          >
            <Bookmark className="size-4" aria-hidden="true" />
            Kaydedilenler
          </Link>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
        <div className="min-w-0">
          {timeline ? (
            <Timeline
              initial={timeline}
              viewer={viewer}
              title="Gönderiler"
              initialSort={initialSort}
              subtitle={viewer ? "Sana göre sıralanır; sekmeyle değiştirebilirsin" : "Gönderi paylaşmak için giriş yap"}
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
