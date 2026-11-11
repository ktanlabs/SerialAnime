import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Bookmark } from "lucide-react";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { EmptyState } from "@/components/ui/kit";
import { listBookmarkedPosts } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Kaydedilenler", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BookmarksPage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="py-4 sm:py-6">
        <EmptyState
          icon={Bookmark}
          title="Kaydedilenler için giriş yap"
          description="Beğendiğin gönderileri kaydet, sonra buradan oku."
          action={
            <Link href="/giris" className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-bold text-accent-fg">
              Giriş yap
            </Link>
          }
        />
      </div>
    );
  }

  const posts = await listBookmarkedPosts(user.id);
  const viewer: TimelineViewer = { id: user.id, name: user.name, image: user.image, username: user.username };

  return (
    <div className="py-4 sm:py-5">
      <Timeline
        initial={{ posts, nextCursor: null }}
        viewer={viewer}
        eyebrow="Topluluk"
        leading={
          <Link
            href="/topluluk"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors hover:text-fg"
            aria-label="Akışa dön"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        }
        title="Kaydedilenler"
        subtitle="Yalnızca sen görebilirsin"
        emptyText="Henüz kaydedilmiş gönderi yok. Gönderilerin altındaki yer imi simgesiyle buraya ekleyebilirsin."
      />
    </div>
  );
}
