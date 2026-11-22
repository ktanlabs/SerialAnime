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

/**
 * Gönderi sayfası: konuşma zinciri, odaklanmış gönderi, yanıt kutusu ve yanıtlar.
 * Tek yüzey kullanılır; ayrım kutu yerine ince ayraç ve başlıkla yapılır.
 */
export function Thread({ post, ancestors, replies: initialReplies, viewer }: ThreadProps) {
  const [replies, setReplies] = useState(initialReplies);
  const [quoteOf, setQuoteOf] = useState<EmbeddedPost | null>(null);

  const parentUsername = post.author.username;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header className="flex items-start gap-3">
        <Link
          href="/topluluk"
          className="press grid size-10 shrink-0 place-items-center rounded-full bg-muted/40 text-muted-foreground outline-none ring-1 ring-foreground/8 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Akışa dön"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Topluluk · Gönderi</p>
          <h1 className="mt-1 text-[1.35rem] font-semibold leading-tight tracking-[-0.03em] sm:text-2xl">
            Konuşma
          </h1>
          <p className="mt-1 text-xs tabular-nums text-muted-foreground">
            {post.replyCount} yanıt · {post.repostCount} yeniden paylaşım · {post.likeCount} beğeni
          </p>
        </div>
      </header>

      <div className="overflow-hidden rounded-2xl bg-card/60 ring-1 ring-foreground/8">
        {ancestors.length > 0 ? (
          <p className="border-b border-border/60 bg-muted/25 px-4 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Konuşma zinciri
          </p>
        ) : null}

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
            <p className="bg-muted/25 px-4 py-4 text-sm text-muted-foreground">
              Yanıtlamak için{" "}
              <Link
                href="/giris"
                className="rounded font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                giriş yap
              </Link>
              .
            </p>
          )}
        </div>
      </div>

      <section aria-labelledby="yanitlar-basligi" className="flex min-w-0 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 id="yanitlar-basligi" className="text-sm font-semibold">
            Yanıtlar
          </h2>
          <p className="text-xs tabular-nums text-muted-foreground">{replies.length} yanıt</p>
        </div>

        {replies.length === 0 ? (
          <p className="rounded-xl bg-muted/20 px-4 py-9 text-center text-sm text-muted-foreground ring-1 ring-foreground/8">
            Henüz yanıt yok. İlk yanıtı sen yaz.
          </p>
        ) : (
          <ol className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-muted/20 ring-1 ring-foreground/8 [&>li>article]:border-b-0">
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
          </ol>
        )}
      </section>

      <QuoteDialog
        open={quoteOf !== null}
        onOpenChange={(open) => (open ? undefined : setQuoteOf(null))}
        quoteOf={quoteOf}
        viewer={viewer}
        onQuoted={(created) => setReplies((current) => [created, ...current])}
      />
    </div>
  );
}
