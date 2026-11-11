import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Thread } from "@/components/community/Thread";
import type { TimelineViewer } from "@/components/community/Timeline";
import { getPostById, listAncestors, listReplies } from "@/lib/community/posts";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gönderi", robots: { index: false, follow: false } };

interface PageProps {
  params: Promise<{ postId: string }>;
}

export default async function PostThreadPage({ params }: PageProps) {
  const { postId } = await params;
  const user = await getSessionUser();
  const viewerId = user?.id ?? null;

  const post = await getPostById(postId, viewerId);
  if (!post) notFound();

  const [ancestors, replies] = await Promise.all([listAncestors(post.id, viewerId), listReplies(post.id, viewerId)]);
  const viewer: TimelineViewer | null = user
    ? { id: user.id, name: user.name, image: user.image, username: user.username }
    : null;

  return (
    <div className="mx-auto w-full max-w-2xl py-4 sm:py-5">
      <Thread post={post} ancestors={ancestors} replies={replies} viewer={viewer} />
    </div>
  );
}
