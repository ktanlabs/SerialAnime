import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PostCard } from "@/components/community/PostCard";
import { ThreadReplies } from "@/components/community/ThreadReplies";
import { getPostById } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gönderi", robots: { index: false, follow: false } };

interface PageProps {
  params: Promise<{ postId: string }>;
}

export default async function PostThreadPage({ params }: PageProps) {
  const { postId } = await params;
  const user = await getSessionUser();

  const post = await getPostById(postId, user?.id ?? null);
  if (!post) notFound();

  return (
    <div className="flex flex-col gap-4 py-5">
      <Link
        href="/topluluk"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Topluluk akışı
      </Link>
      <PostCard post={post} mine={post.author.id === user?.id} linkToThread={false} />
      <ThreadReplies postId={post.id} parentAuthorUsername={post.author.username} viewerId={user?.id ?? null} />
    </div>
  );
}
