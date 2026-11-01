"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PostDto } from "@/lib/community/posts";
import { PostCard } from "@/components/community/PostCard";
import { PostComposer } from "@/components/community/PostComposer";
import { cn } from "@/lib/core/cn";

interface FeedProps {
  viewerId: string | null;
}

type Tab = "following" | "for_you";
type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; posts: PostDto[] };

export function Feed({ viewerId }: FeedProps) {
  const [tab, setTab] = useState<Tab>("following");
  const [state, setState] = useState<LoadState>({ status: "loading" });

  async function load(nextTab: Tab) {
    setState({ status: "loading" });
    try {
      const response = await fetch(`/api/posts?tab=${nextTab}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as { posts: PostDto[] };
      setState({ status: "ready", posts: data.posts });
    } catch {
      setState({ status: "error" });
    }
  }

  useEffect(() => {
    void load(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  if (!viewerId) {
    return (
      <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
        Topluluğu görmek için{" "}
        <Link href="/giris" className="font-semibold text-accent">
          giriş yap
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Akış" className="flex gap-2">
        {(
          [
            ["following", "Takip Ettiklerin"],
            ["for_you", "Sana Özel"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "h-10 rounded-full px-4 text-sm font-semibold transition-colors",
              tab === value ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <PostComposer
        onPosted={(post) => setState((s) => (s.status === "ready" ? { ...s, posts: [post, ...s.posts] } : s))}
      />

      {state.status === "loading" ? (
        <div className="h-32 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Akış yükleniyor" />
      ) : state.status === "error" ? (
        <div role="alert" className="rounded-card border border-line bg-surface p-4 text-sm">
          <p className="text-danger">Akış yüklenemedi.</p>
          <button type="button" onClick={() => void load(tab)} className="mt-2 font-semibold text-accent">
            Tekrar dene
          </button>
        </div>
      ) : state.posts.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          {tab === "following"
            ? "Henüz kimseyi takip etmiyorsun ya da paylaşım yok. Birilerini takip et, gönderileri burada gör."
            : "Son günlerde öne çıkan bir gönderi yok."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {state.posts.map((post) => (
            <li key={post.id}>
              <PostCard
                post={post}
                mine={post.author.id === viewerId}
                onDeleted={(id) => setState((s) => (s.status === "ready" ? { ...s, posts: s.posts.filter((p) => p.id !== id) } : s))}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
