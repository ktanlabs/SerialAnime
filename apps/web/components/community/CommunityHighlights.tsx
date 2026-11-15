import Link from "next/link";
import { ArrowRight, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { relativeTimeTr } from "@serialanime/shared";
import { Avatar } from "@/components/ui/kit";
import type { PostDto } from "@/lib/community/posts";

/** Ana sayfa: topluluğun son gönderileri (kısa liste, tam kart yerine özet). */
export function CommunityHighlights({ posts }: { posts: PostDto[] }) {
  return (
    <section aria-label="Topluluk">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Topluluk</p>
          <h2 className="text-base font-semibold sm:text-[1.05rem]">Topluluktan</h2>
        </div>
        <Link
          href="/topluluk"
          className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-field)] px-1 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-fg"
        >
          Akışa git
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {posts.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-dashed border-line p-4 text-sm text-muted-foreground">
          Topluluk henüz sessiz.{" "}
          <Link href="/topluluk" className="font-semibold text-accent">
            İlk gönderiyi sen paylaş
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {posts.map((post) => {
            const display = post.repostOf ?? post;
            const author = display.author;
            return (
              <li key={post.id}>
                <Link
                  href={`/topluluk/gonderi/${display.id}`}
                  className="block py-3.5 transition-colors hover:bg-surface-2/50"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <Avatar name={author.name || author.username || "?"} src={author.image} size="sm" className="size-7" />
                    <span className="min-w-0 truncate font-semibold">{author.name}</span>
                    <span className="hidden truncate text-muted-foreground sm:inline">@{author.username ?? "kullanici"}</span>
                    {post.repostOf ? <Repeat2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">{relativeTimeTr(display.createdAt)}</span>
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[0.9375rem] leading-snug">{display.body}</span>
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
