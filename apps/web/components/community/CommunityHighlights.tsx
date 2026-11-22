import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { relativeTimeTr } from "@serialanime/shared";
import { Avatar, SectionHeader } from "@/components/ui/kit";
import type { PostDto } from "@/lib/community/posts";

/**
 * Ana sayfa: topluluğun son gönderileri (tam kart yerine kısa özet).
 * `header=false`: bölüm başlığı ve "akışa git" bağlantısı dış blokta durur.
 */
export function CommunityHighlights({ posts, header = true }: { posts: PostDto[]; header?: boolean }) {
  return (
    <section aria-label="Topluluk" className="flex flex-col gap-3">
      {header ? (
        <SectionHeader
          eyebrow="Topluluk"
          title="Topluluktan"
          action={
            <Link
              href="/topluluk"
              className="press -mr-1 inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Akışa git
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          }
        />
      ) : null}

      {posts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card/60 p-4 text-sm text-muted-foreground">
          Topluluk henüz sessiz.{" "}
          <Link href="/topluluk" className="font-semibold text-primary hover:underline">
            İlk gönderiyi sen paylaş
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {posts.map((post) => {
            const display = post.repostOf ?? post;
            const author = display.author;
            return (
              <li key={post.id}>
                <Link
                  href={`/topluluk/gonderi/${display.id}`}
                  className="press block py-3.5 transition-colors hover:bg-muted/25"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <Avatar name={author.name || author.username || "?"} src={author.image} size="sm" className="size-7" />
                    <span className="min-w-0 truncate font-semibold">{author.name}</span>
                    <span className="hidden truncate text-muted-foreground sm:inline">@{author.username ?? "kullanici"}</span>
                    {post.repostOf ? (
                      <Repeat2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    ) : null}
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      {relativeTimeTr(display.createdAt)}
                    </span>
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[0.9375rem] leading-relaxed">{display.body}</span>
                  <span className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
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
