import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { listTimeline } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ tag: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tag } = await params;
  return { title: `#${decodeURIComponent(tag)}` };
}

/** Etiket akışı: gövdesinde #etiket geçen kök gönderiler. */
export default async function HashtagPage({ params }: PageProps) {
  const { tag } = await params;
  // Yalnızca harf/rakam: sorguya joker karakter sızmasın.
  const hashtag = decodeURIComponent(tag).toLowerCase().replace(/[^a-z0-9\u0131\u011f\u00fc\u015f\u00f6\u00e7i]/g, "").slice(0, 30);
  const user = await getSessionUser();
  const timeline = await listTimeline({ viewerId: user?.id ?? null, hashtag }).catch(() => ({ posts: [], nextCursor: null }));

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <div className="py-4 sm:py-5">
      <Timeline
        initial={timeline}
        viewer={viewer}
        eyebrow="Etiket"
        leading={
          <Link
            href="/topluluk"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Akışa dön"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        }
        title={`#${hashtag}`}
        subtitle="Etiket akışı"
        emptyText={`#${hashtag} etiketli gönderi bulunamadı.`}
      />
    </div>
  );
}
