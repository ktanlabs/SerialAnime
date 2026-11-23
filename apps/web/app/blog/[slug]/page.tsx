import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { readingMinutes } from "@serialanime/shared";
import { BlogBody } from "@/components/blog/BlogBody";
import { Badge, Page, Panel } from "@/components/ui/kit";
import { getPublishedPost } from "@/lib/content/blog";

export const revalidate = 300;

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedPost(slug).catch(() => null);
  if (!post) return { title: "Yazı bulunamadı", robots: { index: false } };
  return {
    title: post.title,
    description: post.excerpt,
    openGraph: { type: "article", title: post.title, description: post.excerpt, publishedTime: post.publishedAt },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPublishedPost(slug).catch(() => null);
  if (!post) notFound();

  return (
    <Page width="narrow" className="gap-5 py-5">
      <Link
        href="/blog"
        className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Blog
      </Link>

      <article className="flex flex-col gap-5">
        <header className="flex flex-col gap-2.5">
          <p className="eyebrow">
            <span className="h-px w-5 shrink-0 bg-primary" aria-hidden="true" />
            Yazı
          </p>
          <h1 className="text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-balance sm:text-4xl">{post.title}</h1>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Badge>{dateFormat.format(new Date(post.publishedAt))}</Badge>
            {post.authorName ? <Badge tone="accent">@{post.authorName}</Badge> : null}
            <Badge>{readingMinutes(post.body)} dk okuma</Badge>
          </div>
          {post.excerpt ? <p className="mt-1 text-[1.05rem] leading-relaxed text-muted-foreground">{post.excerpt}</p> : null}
        </header>

        <Panel padded={false} className="prose-block p-5 ring-foreground/10 sm:p-7">
          <BlogBody source={post.body} />
        </Panel>
      </article>

      <footer className="flex items-center justify-between gap-3 border-t border-border/60 pt-4">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-semibold text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Tüm yazılar
        </Link>
        <Link
          href="/surum-notlari"
          className="rounded-md text-sm font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sürüm notları
        </Link>
      </footer>
    </Page>
  );
}
