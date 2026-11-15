"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { PostDto } from "@/lib/community/posts";
import { PostCard } from "@/components/community/PostCard";
import { PostComposer } from "@/components/community/PostComposer";
import { QuoteDialog } from "@/components/community/QuoteDialog";
import type { EmbeddedPost } from "@/lib/community/posts";
import type { TimelineViewer } from "@/components/community/Timeline";

interface ThreadProps {
  post: PostDto;
  ancestors: PostDto[];
  replies: PostDto[];
  viewer: TimelineViewer | null;
}

/** Gönderi sayfası: üstteki zincir, odaklanmış gönderi, yanıt kutusu ve yanıtlar. */
export function Thread({ post, ancestors, replies: initialReplies, viewer }: ThreadProps) {
  const [replies, setReplies] = useState(initialReplies);
  const [quoteOf, setQuoteOf] = useState<EmbeddedPost | null>(null);

  const parentUsername = post.author.username;

  return (
    <section className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <Link
          href="/topluluk"
          className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface-2 hover:text-fg"
          aria-label="Akışa dön"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <p className="eyebrow">Gönderi</p>
          <h1 className="font-display text-lg font-bold leading-tight tracking-tight">Konuşma</h1>
          <p className="text-xs text-muted-foreground">
            {post.replyCount} yanıt · {post.repostCount} yeniden paylaşım
          </p>
        </div>
      </header>

      {ancestors.map((ancestor) => (
        <PostCard key={ancestor.id} post={ancestor} mine={ancestor.author.id === viewer?.id} />
      ))}

      <PostCard post={post} mine={post.author.id === viewer?.id} variant="focus" onQuoted={setQuoteOf} />

      <div id="yanitla" className="scroll-mt-24">
        {viewer ? (
          <PostComposer
            viewer={viewer}
            parentId={post.id}
            placeholder={parentUsername ? `@${parentUsername} kişisine yanıt` : "Yanıtla"}
            onPosted={(reply) => setReplies((current) => [...current, reply])}
          />
        ) : (
          <p className="border-b border-line px-4 py-4 text-sm text-muted-foreground sm:px-5">
            Yanıtlamak için{" "}
            <Link href="/giris" className="font-semibold text-accent">
              giriş yap
            </Link>
            .
          </p>
        )}
      </div>

      {replies.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground sm:px-5">Henüz yanıt yok. İlk yanıtı sen yaz.</p>
      ) : (
        <ul className="[&>li:last-child>article]:border-b-0">
          {replies.map((reply) => (
            <li key={reply.id}>
              <PostCard
                post={reply}
                mine={reply.author.id === viewer?.id}
                onDeleted={(id) => setReplies((current) => current.filter((item) => item.id !== id))}
                onQuoted={setQuoteOf}
              />
            </li>
          ))}
        </ul>
      )}

      <QuoteDialog open={quoteOf !== null} onOpenChange={(open) => (open ? undefined : setQuoteOf(null))} quoteOf={quoteOf} viewer={viewer} onQuoted={(created) => setReplies((current) => [created, ...current])} />
    </section>
  );
}
