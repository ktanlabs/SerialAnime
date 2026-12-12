import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, CalendarDays, Clock, UserRound } from "lucide-react";
import { readingMinutes } from "@serialanime/shared";
import { BlogBody } from "@/components/blog/BlogBody";
import { Page } from "@/components/ui/kit";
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

/** Tek yazı — kapak bandı, okuma kolonu ve alt gezinme. */
export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPublishedPost(slug).catch(() => null);
  if (!post) notFound();

  const minutes = readingMinutes(post.body);

  return (
    <Page width="default" className="gap-4 py-5 sm:gap-5 sm:py-8">
      <Link
        href="/blog"
        className="press inline-flex w-fit items-center gap-1.5 rounded-control text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Blog
      </Link>

      <article className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header className="relative overflow-hidden rounded-surface border bg-card shadow-surface">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_16%,var(--card)),transparent_66%)]"
          />
          <div className="relative flex flex-col gap-3 p-5 sm:p-7">
            <p className="kicker">Yazı</p>
            <h1 className="font-secondary text-[1.7rem] font-bold leading-[1.08] tracking-[-0.035em] text-balance sm:text-[2.35rem]">
              {post.title}
            </h1>
            {post.excerpt ? (
              <p className="max-w-[60ch] text-[0.9rem] leading-relaxed text-muted-foreground text-pretty sm:text-[0.98rem]">
                {post.excerpt}
              </p>
            ) : null}

            <ul className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.72rem] font-medium text-muted-foreground">
              <li className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                {dateFormat.format(new Date(post.publishedAt))}
              </li>
              {post.authorName ? (
                <li className="inline-flex items-center gap-1.5">
                  <UserRound className="size-3.5" aria-hidden="true" />@{post.authorName}
                </li>
              ) : null}
              <li className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" aria-hidden="true" />
                {minutes} dk okuma
              </li>
            </ul>
          </div>
        </header>

        <div className="prose-block rounded-surface border bg-card p-5 leading-relaxed shadow-surface sm:p-7">
          <BlogBody source={post.body} />
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 rounded-control text-sm font-semibold text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Tüm yazılar
          </Link>
          <Link
            href="/surum-notlari"
            className="inline-flex items-center gap-1.5 rounded-control text-sm font-semibold text-muted-foreground transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sürüm notları
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </footer>
      </article>
    </Page>
  );
}
