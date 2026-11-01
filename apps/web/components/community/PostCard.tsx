"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, Heart, MessageCircle, Repeat2, Trash2 } from "lucide-react";
import { applyOptimisticDelta, relativeTimeTr } from "@serialanime/shared";
import { ReportButton } from "@/components/moderation/ReportButton";
import type { PostDto } from "@/lib/community/posts";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

interface PostCardProps {
  post: PostDto;
  mine: boolean;
  onDeleted?: (id: string) => void;
  /** Yanıt sayfasında/dizisinde göstermek istemiyorsak (ör. ana gönderi zaten üstte). */
  linkToThread?: boolean;
}

async function toggle(url: string, active: boolean): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function PostCard({ post, mine, onDeleted, linkToThread = true }: PostCardProps) {
  const isClient = useIsClient();
  const [state, setState] = useState(post);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const original = state.repostOf;
  const display = original ?? state;

  async function like() {
    setError(null);
    const next = !state.liked;
    setState((s) => ({ ...s, liked: next, likeCount: applyOptimisticDelta(s, "likeCount", s.liked, next).likeCount }));
    if (!(await toggle(`/api/posts/${display.id}/like`, next))) {
      setState((s) => ({ ...s, liked: !next, likeCount: applyOptimisticDelta(s, "likeCount", !next, next).likeCount }));
      setError("Kaydedilemedi.");
    }
  }

  async function bookmark() {
    setError(null);
    const next = !state.bookmarked;
    setState((s) => ({ ...s, bookmarked: next }));
    if (!(await toggle(`/api/posts/${display.id}/bookmark`, next))) {
      setState((s) => ({ ...s, bookmarked: !next }));
      setError("Kaydedilemedi.");
    }
  }

  async function repost() {
    setError(null);
    const next = !state.reposted;
    setState((s) => ({ ...s, reposted: next, repostCount: applyOptimisticDelta(s, "repostCount", s.reposted, next).repostCount }));
    if (!(await toggle(`/api/posts/${display.id}/repost`, next))) {
      setState((s) => ({ ...s, reposted: !next, repostCount: applyOptimisticDelta(s, "repostCount", !next, next).repostCount }));
      setError("Kaydedilemedi.");
    }
  }

  async function remove() {
    try {
      const response = await fetch(`/api/posts/${state.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      onDeleted?.(state.id);
    } catch {
      setError("Silinemedi. Tekrar dene.");
    }
  }

  const header = (
    <>
      {state.repostOf ? (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Repeat2 className="size-3.5" aria-hidden="true" />@{state.author.username ?? "kullanıcı"} yeniden paylaştı
        </p>
      ) : null}

      <div className="flex items-baseline gap-2 text-sm">
        <span className="font-semibold">@{display.author.username ?? "kullanıcı"}</span>
        <span className="text-xs text-muted">{isClient ? relativeTimeTr(display.createdAt) : ""}</span>
      </div>

      <p className="mt-1 whitespace-pre-line break-words text-[0.95rem] leading-relaxed">{display.body}</p>
    </>
  );

  const body = (
    <article className="rounded-card border border-line bg-surface p-4">
      {linkToThread ? (
        <Link href={`/topluluk/gonderi/${display.id}`} className="block">
          {header}
        </Link>
      ) : (
        header
      )}

      <div className="mt-3 -ml-2 flex items-center gap-1 text-muted">
        <span className="flex items-center">
          <span className="grid size-9 place-items-center rounded-full">
            <MessageCircle className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums">{display.replyCount}</span>
        </span>

        <button type="button" onClick={() => void repost()} aria-pressed={state.reposted} className={cn("flex items-center", state.reposted && "text-success")}>
          <span className="grid size-9 place-items-center rounded-full">
            <Repeat2 className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums">{state.repostCount}</span>
        </button>

        <button type="button" onClick={() => void like()} aria-pressed={state.liked} className={cn("flex items-center", state.liked && "text-sakura")}>
          <span className="grid size-9 place-items-center rounded-full">
            <Heart className={cn("size-[18px]", state.liked && "fill-current")} aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums">{state.likeCount}</span>
        </button>

        <button type="button" onClick={() => void bookmark()} aria-pressed={state.bookmarked} className={cn("ml-auto flex items-center", state.bookmarked && "text-accent")}>
          <span className="grid size-9 place-items-center rounded-full">
            <Bookmark className={cn("size-[18px]", state.bookmarked && "fill-current")} aria-hidden="true" />
          </span>
        </button>

        {!mine ? <ReportButton targetType="post" targetId={display.id} /> : null}

        {mine && !state.repostOf ? (
          confirmingDelete ? (
            <button type="button" onClick={() => void remove()} className="grid size-9 place-items-center rounded-full text-danger" aria-label="Silmeyi onayla">
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </button>
          ) : (
            <button type="button" onClick={() => setConfirmingDelete(true)} className="grid size-9 place-items-center rounded-full" aria-label="Gönderiyi sil">
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </button>
          )
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </article>
  );

  return body;
}
