import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedPosts } from "@/lib/content/blog";

export const metadata: Metadata = { title: "Blog", description: "SerialAnime blog: duyurular, rehberler ve yazılar." };
export const revalidate = 300;

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts(30).catch(() => null);

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Blog</h1>
      {posts === null ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Yazılar şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : posts.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">Henüz yazı yok.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link href={`/blog/${post.slug}`} className="block rounded-card border border-line bg-surface p-4">
                <h2 className="font-display text-xl font-semibold">{post.title}</h2>
                <p className="mt-1 text-xs text-muted">
                  {dateFormat.format(new Date(post.publishedAt))}
                  {post.authorName ? ` · @${post.authorName}` : ""}
                </p>
                <p className="mt-2 line-clamp-3 text-sm text-muted">{post.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
