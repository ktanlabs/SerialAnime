import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    <article className="flex flex-col gap-4 py-5">
      <Link href="/blog" className="text-sm font-semibold text-accent">
        ← Blog
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold tracking-tight">{post.title}</h1>
        <p className="text-xs text-muted">
          {dateFormat.format(new Date(post.publishedAt))}
          {post.authorName ? ` · @${post.authorName}` : ""} · {readingMinutes(post.body)} dk okuma
        </p>
      </header>
      <BlogBody source={post.body} />
    </article>
  );
}
