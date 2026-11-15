import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { Badge, Callout, EmptyState, PageHeader, Panel } from "@/components/ui/kit";
import { listPublishedPosts } from "@/lib/content/blog";

export const metadata: Metadata = { title: "Blog", description: "SerialAnime blog: duyurular, rehberler ve yazılar." };
export const revalidate = 300;

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts(30).catch(() => null);
  const [featured, ...rest] = posts ?? [];

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="SerialAnime"
        title="Blog"
        description="Duyurular, rehberler ve sezon değerlendirmeleri."
      />

      {posts === null ? (
        <Callout tone="danger">Yazılar şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : posts.length === 0 ? (
        <EmptyState icon={Newspaper} title="Henüz yazı yok" description="İlk yazı yayınlandığında burada görünecek." />
      ) : (
        <div className="flex flex-col gap-5">
          {featured ? (
            <Panel tone="accent" padded={false} className="overflow-hidden">
              <Link href={`/blog/${featured.slug}`} className="group flex flex-col gap-2 p-5 sm:p-6">
                <span className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Badge tone="accent">Öne çıkan</Badge>
                  {dateFormat.format(new Date(featured.publishedAt))}
                  {featured.authorName ? ` · @${featured.authorName}` : ""}
                </span>
                <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl group-hover:text-accent">
                  {featured.title}
                </h2>
                <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{featured.excerpt}</p>
                <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                  Yazıyı oku
                  <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </Panel>
          ) : null}

          {rest.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <li key={post.slug}>
                  <Panel padded={false} className="h-full transition-colors hover:border-accent/40">
                    <Link href={`/blog/${post.slug}`} className="group flex h-full flex-col gap-2 rounded-[var(--radius-card)] p-4">
                      <p className="text-xs font-semibold text-muted-foreground">
                        {dateFormat.format(new Date(post.publishedAt))}
                        {post.authorName ? ` · @${post.authorName}` : ""}
                      </p>
                      <h2 className="line-clamp-2 font-display text-lg font-bold leading-snug tracking-tight group-hover:text-accent">
                        {post.title}
                      </h2>
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                      <span className="mt-auto pt-2 text-sm font-semibold text-accent">Yazıyı oku</span>
                    </Link>
                  </Panel>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
