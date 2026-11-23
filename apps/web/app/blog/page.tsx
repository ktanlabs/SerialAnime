import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { Callout, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { listPublishedPosts } from "@/lib/content/blog";

export const metadata: Metadata = { title: "Blog", description: "SerialAnime blog: duyurular, rehberler ve yazılar." };
export const revalidate = 300;

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts(30).catch(() => null);
  const [featured, ...rest] = posts ?? [];

  return (
    <Page className="gap-5 sm:gap-6">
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
        <div className="flex flex-col gap-4">
          {featured ? (
            <Link
              href={`/blog/${featured.slug}`}
              className="group flex flex-col gap-2.5 rounded-xl bg-muted/25 p-5 ring-1 ring-foreground/8 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
            >
              <p className="eyebrow">Öne çıkan yazı</p>
              <h2 className="max-w-2xl text-2xl font-semibold leading-tight tracking-[-0.03em] text-balance group-hover:text-primary sm:text-3xl">
                {featured.title}
              </h2>
              <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{featured.excerpt}</p>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                {dateFormat.format(new Date(featured.publishedAt))}
                {featured.authorName ? <span aria-hidden="true">·</span> : null}
                {featured.authorName ? <span>@{featured.authorName}</span> : null}
                <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  Yazıyı oku
                  <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </span>
            </Link>
          ) : null}

          {rest.length > 0 ? (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/20 ring-1 ring-foreground/8">
              {rest.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="group flex flex-col gap-1 p-4 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-5"
                  >
                    <span className="text-xs text-muted-foreground">
                      {dateFormat.format(new Date(post.publishedAt))}
                      {post.authorName ? ` · @${post.authorName}` : ""}
                    </span>
                    <span className="text-base font-semibold leading-snug tracking-[-0.02em] group-hover:text-primary">{post.title}</span>
                    <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </Page>
  );
}
