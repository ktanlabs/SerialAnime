import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "@/components/ui/kit";
import { listPublishedPosts } from "@/lib/content/blog";

export const metadata: Metadata = { title: "Blog", description: "SerialAnime blog: duyurular, rehberler ve yazılar." };
export const revalidate = 300;

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts(30).catch(() => null);

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="SerialAnime"
        title="Blog"
        description="Duyurular, rehberler ve sezon değerlendirmeleri."
      />

      {posts === null ? (
        <p role="status" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted">
          Yazılar şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : posts.length === 0 ? (
        <EmptyState icon={Newspaper} title="Henüz yazı yok" description="İlk yazı yayınlandığında burada görünecek." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {posts.map((post) => (
            <li key={post.slug}>
              <Panel className="h-full p-0 transition-colors hover:border-line-strong">
                <Link href={`/blog/${post.slug}`} className="flex h-full flex-col gap-2 rounded-[var(--radius-card)] p-5">
                  <p className="text-xs font-semibold text-muted">
                    {dateFormat.format(new Date(post.publishedAt))}
                    {post.authorName ? ` · @${post.authorName}` : ""}
                  </p>
                  <h2 className="font-display text-xl font-bold leading-snug tracking-tight">{post.title}</h2>
                  <p className="line-clamp-3 text-sm leading-relaxed text-muted">{post.excerpt}</p>
                  <span className="mt-auto pt-2 text-sm font-semibold text-accent">Yazıyı oku</span>
                </Link>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
