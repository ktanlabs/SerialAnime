"use client";

import { useCallback, useEffect, useState } from "react";
import type { PostDto } from "@/lib/community/posts";
import { PostCard } from "@/components/community/PostCard";
import { PostComposer } from "@/components/community/PostComposer";

interface ThreadRepliesProps {
  postId: string;
  parentAuthorUsername: string | null;
  viewerId: string | null;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; replies: PostDto[] };

/** Ana gönderinin altındaki yanıtlar: yanıt kutusu + liste, tek bir client bileşende (state paylaşımı için). */
export function ThreadReplies({ postId, parentAuthorUsername, viewerId }: ThreadRepliesProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/posts/${postId}/replies`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as { replies: PostDto[] };
      setState({ status: "ready", replies: data.replies });
    } catch {
      setState({ status: "error" });
    }
  }, [postId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex flex-col gap-4">
      {viewerId ? (
        <PostComposer
          parentId={postId}
          placeholder={parentAuthorUsername ? `@${parentAuthorUsername} kişisine yanıt` : "Yanıtla"}
          onPosted={(post) => setState((s) => (s.status === "ready" ? { ...s, replies: [...s.replies, post] } : { status: "ready", replies: [post] }))}
        />
      ) : null}

      {state.status === "loading" ? (
        <div className="h-20 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Yanıtlar yükleniyor" />
      ) : state.status === "error" ? (
        <div role="alert" className="rounded-card border border-line bg-surface p-4 text-sm">
          <p className="text-danger">Yanıtlar yüklenemedi.</p>
          <button type="button" onClick={() => void load()} className="mt-2 font-semibold text-accent">
            Tekrar dene
          </button>
        </div>
      ) : state.replies.length === 0 ? (
        <p className="text-sm text-muted">Henüz yanıt yok. İlk yanıtı sen yaz.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {state.replies.map((reply) => (
            <li key={reply.id}>
              <PostCard
                post={reply}
                mine={reply.author.id === viewerId}
                onDeleted={(id) => setState((s) => (s.status === "ready" ? { ...s, replies: s.replies.filter((r) => r.id !== id) } : s))}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
