import type { Metadata } from "next";
import { Newspaper } from "lucide-react";
import { BlogFeed } from "@/components/blog/BlogFeed";
import { Callout, EmptyState, Page } from "@/components/ui/kit";
import { listPublishedPosts } from "@/lib/content/blog";

export const metadata: Metadata = { title: "Blog", description: "SerialAnime blog: duyurular, rehberler ve yazılar." };
export const revalidate = 300;

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts(30).catch(() => null);

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <header className="relative overflow-hidden rounded-surface border bg-card px-5 py-6 shadow-surface sm:px-7 sm:py-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(130deg,color-mix(in_oklab,var(--primary)_18%,var(--card)),transparent_60%)]"
        />
        <div className="relative flex flex-col gap-2">
          <p className="kicker">Yazılar</p>
          <h1 className="font-secondary text-[1.9rem] font-bold leading-[1.05] tracking-[-0.04em] sm:text-[2.6rem]">
            Blog
          </h1>
          <p className="max-w-[56ch] text-[0.9rem] leading-relaxed text-muted-foreground sm:text-[0.95rem]">
            Duyurular, rehberler ve sezon değerlendirmeleri. Yeni yazılar burada, başlık sırasıyla.
          </p>
        </div>
      </header>

      {posts === null ? (
        <Callout tone="danger">Yazılar şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : posts.length === 0 ? (
        <EmptyState icon={Newspaper} title="Henüz yazı yok" description="İlk yazı yayınlandığında burada görünecek." />
      ) : (
        <BlogFeed posts={posts} />
      )}
    </Page>
  );
}
