import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { relativeTimeTr } from "@serialanime/shared";
import { Avatar, SectionHeader } from "@/components/ui/kit";
import type { PostDto } from "@/lib/community/posts";

/**
 * Ana sayfa: topluluğun son gönderileri (tam kart yerine kısa özet).
 * `header=false`: bölüm başlığı ve "akışa git" bağlantısı dış blokta durur.
 *
 * Masaüstünde üç sütunlu yüzey ızgarası, mobilde tek sütun. Kartlar birbirinden
 * çizgiyle değil yüzey farkıyla ayrılır.
 */
export function CommunityHighlights({ posts, header = true }: { posts: PostDto[]; header?: boolean }) {
  return (
    <section aria-label="Topluluk" className="flex flex-col gap-3">
      {header ? (
        <SectionHeader
          eyebrow="Topluluk"
          title="Topluluktan"
          action={
            <Link href="/topluluk" className="chip">
              Akışa git
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          }
        />
      ) : null}

      {posts.length === 0 ? (
        <p className="rounded-surface border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
          Topluluk henüz sessiz.{" "}
          <Link href="/topluluk" className="font-semibold text-primary hover:underline">
            İlk gönderiyi sen paylaş
          </Link>
          .
        </p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-3">
          {posts.map((post) => {
            const display = post.repostOf ?? post;
            const author = display.author;
            return (
              <li key={post.id} className="min-w-0">
                <Link
                  href={`/topluluk/gonderi/${display.id}`}
                  className="press flex h-full flex-col gap-2 rounded-surface bg-card p-3.5 ring-1 ring-foreground/10 transition-colors hover:bg-card/70 hover:ring-foreground/20"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <Avatar name={author.name || author.username || "?"} src={author.image} size="sm" className="size-7" />
                    <span className="min-w-0 truncate font-semibold">{author.name}</span>
                    {post.repostOf ? (
                      <Repeat2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    ) : null}
                    <span className="ml-auto shrink-0 text-[0.68rem] text-muted-foreground">
                      {relativeTimeTr(display.createdAt)}
                    </span>
                  </span>
                  <span className="line-clamp-3 text-[0.875rem] leading-relaxed text-foreground/85">{display.body}</span>
                  <span className="mt-auto flex items-center gap-4 pt-1 text-[0.7rem] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="size-3.5" aria-hidden="true" />
                      {display.replyCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Repeat2 className="size-3.5" aria-hidden="true" />
                      {display.repostCount}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="size-3.5" aria-hidden="true" />
                      {display.likeCount}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
