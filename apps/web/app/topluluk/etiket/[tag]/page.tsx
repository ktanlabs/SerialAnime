import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Hash } from "lucide-react";
import { Timeline, type TimelineViewer } from "@/components/community/Timeline";
import { getHashtagStats, listTimeline, normalizeHashtag } from "@/lib/community/posts";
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
  const hashtag = normalizeHashtag(decodeURIComponent(tag));
  const user = await getSessionUser();
  const [timeline, stats] = await Promise.all([
    listTimeline({ viewerId: user?.id ?? null, hashtag }).catch(() => ({ posts: [], nextCursor: null })),
    getHashtagStats(hashtag).catch(() => ({ postCount: 0, related: [] })),
  ]);

  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <div className="flex flex-col gap-4 py-4 sm:py-5">
      <Timeline
        initial={timeline}
        viewer={viewer}
        hashtag={hashtag}
        eyebrow="Etiket"
        leading={
          <Link
            href="/topluluk"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Akışa dön"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        }
        title={`#${hashtag}`}
        subtitle={
          stats.postCount > 0
            ? `${stats.postCount} gönderide geçiyor`
            : "Bu etiketle henüz gönderi yok"
        }
        emptyText={`#${hashtag} etiketli gönderi bulunamadı.`}
      />

      {/* İlgili etiketler: aynı gönderilerde birlikte geçen etiketler, gerçek gönderi metninden. */}
      {stats.related.length > 0 ? (
        <section aria-label="İlgili etiketler" className="flex flex-col gap-2">
          <h2 className="eyebrow">Birlikte kullanılan etiketler</h2>
          <ul className="flex flex-wrap gap-1.5">
            {stats.related.map((related) => (
              <li key={related.tag}>
                <Link
                  href={`/topluluk/etiket/${encodeURIComponent(related.tag)}`}
                  className="press inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:border-input hover:bg-muted"
                >
                  <Hash className="size-3 text-muted-foreground" aria-hidden="true" />
                  {related.tag}
                  <span className="tabular-nums text-muted-foreground">{related.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
