import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Bookmark } from "lucide-react";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { Page } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { listBookmarkedPosts } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Kaydedilenler", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function BookmarksPage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <Page>
        <SignedOutCard
          icon={Bookmark}
          title="Kaydedilenler için giriş yap"
          description="Beğendiğin gönderileri kaydet, sonra buradan oku."
          bullets={[
            "Gönderilerin altındaki yer imi simgesiyle tek dokunuşta kaydet.",
            "Kaydettiklerin yalnızca sana görünür.",
            "Akış kaldığın yerden devam eder.",
          ]}
          next="/topluluk/kaydedilenler"
        />
      </Page>
    );
  }

  const posts = await listBookmarkedPosts(user.id);
  const viewer: TimelineViewer = { id: user.id, name: user.name, image: user.image, username: user.username };
  const countLabel =
    posts.length > 0 ? `${posts.length} gönderi · yalnızca sen görürsün` : "Yalnızca sen görebilirsin";

  return (
    <Page className="gap-4 sm:gap-5">
      <Timeline
        initial={{ posts, nextCursor: null }}
        viewer={viewer}
        /* Liste sunucudan geldi: sekmeler genel akışı yükleyip kayıtları ezmesin. */
        live={false}
        eyebrow="Topluluk"
        leading={
          <Link
            href="/topluluk"
            className="press grid size-11 shrink-0 place-items-center rounded-full border border-foreground/15 bg-foreground/5 text-muted-foreground backdrop-blur-md transition-colors hover:text-foreground"
            aria-label="Akışa dön"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        }
        title="Kaydedilenler"
        subtitle={countLabel}
        emptyText="Henüz kaydedilmiş gönderi yok. Gönderilerin altındaki yer imi simgesiyle buraya ekleyebilirsin."
      />
    </Page>
  );
}
