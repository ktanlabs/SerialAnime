import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { readingMinutes } from "@serialanime/shared";
import { BlogBody } from "@/components/blog/BlogBody";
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
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 py-5">
      <Link
        href="/blog"
        className="inline-flex w-fit items-center gap-1.5 rounded-full text-sm font-semibold text-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Blog
      </Link>
      <header className="flex flex-col gap-2 border-b border-line pb-5">
        <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{post.title}</h1>
        <p className="text-sm text-muted">
          {dateFormat.format(new Date(post.publishedAt))}
          {post.authorName ? ` · @${post.authorName}` : ""} · {readingMinutes(post.body)} dk okuma
        </p>
        {post.excerpt ? <p className="mt-1 text-[1.05rem] leading-relaxed text-muted">{post.excerpt}</p> : null}
      </header>
      <BlogBody source={post.body} />
    </article>
  );
}
