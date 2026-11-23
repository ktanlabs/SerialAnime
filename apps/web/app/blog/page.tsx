import type { Metadata } from "next";
import { Newspaper } from "lucide-react";
import { BlogFeed } from "@/components/blog/BlogFeed";
import { Callout, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { listPublishedPosts } from "@/lib/content/blog";

export const metadata: Metadata = { title: "Blog", description: "SerialAnime blog: duyurular, rehberler ve yazılar." };
export const revalidate = 300;

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts(30).catch(() => null);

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
        <BlogFeed posts={posts} />
      )}
    </Page>
  );
}
