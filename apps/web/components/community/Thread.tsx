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
      <Link
        href="/topluluk"
        className="press inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Topluluk
      </Link>

      {ancestors.length > 0 ? (
        <div className="rounded-surface border bg-card px-1">
          {ancestors.map((ancestor) => (
            <PostCard key={ancestor.id} post={ancestor} mine={ancestor.author.id === viewer?.id} />
          ))}
        </div>
      ) : null}

      <PostCard post={post} mine={post.author.id === viewer?.id} variant="focus" onQuoted={setQuoteOf} />

      <section aria-labelledby="yanitlar-basligi" className="flex min-w-0 flex-col gap-3">
        <div>
          <h2 id="yanitlar-basligi" className="text-xl font-bold tracking-[-0.02em]">
            Yanıtlar <span className="text-muted-foreground">({post.replyCount || replies.length})</span>
          </h2>
          <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
            Yanıtlar sırayla eklenir. Bir yanıta yanıt vermek için o yanıtın altındaki &quot;Yanıtla&quot;yı kullan.
          </p>
        </div>

        <div id="yanitla" className="scroll-mt-24">
          {viewer ? (
            <PostComposer
              viewer={viewer}
              parentId={post.id}
              placeholder={parentUsername ? `@${parentUsername} kişisine yanıt` : "Yorum yaz"}
              onPosted={(reply) => setReplies((current) => [...current, reply])}
            />
          ) : (
            <p className="rounded-surface border bg-card px-4 py-4 text-sm text-muted-foreground">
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

        {replies.length === 0 ? (
          <p className="rounded-surface border bg-card px-4 py-9 text-center text-sm text-muted-foreground">
            Henüz yanıt yok. İlk yanıtı sen yaz.
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {replies.map((reply) => (
              <li key={reply.id} className="overflow-hidden rounded-surface border bg-card [&>article]:border-b-0">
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
