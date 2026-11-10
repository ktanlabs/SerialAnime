import Link from "next/link";
import { ArrowRight, Repeat2 } from "lucide-react";
import { relativeTimeTr } from "@serialanime/shared";
import type { PostDto } from "@/lib/community/posts";

/** Ana sayfa: takip ettiklerinin son gönderileri (kısa liste, tam kart yerine özet). */
export function FollowingHighlights({ posts }: { posts: PostDto[] }) {
  return (
    <section aria-label="Takip ettiklerin">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Topluluk</p>
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-[1.4rem]">Takip ettiklerin</h2>
        </div>
        <Link
          href="/topluluk"
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-accent"
        >
          Topluluk
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      {posts.length === 0 ? (
        <p className="mt-3 rounded-[var(--radius-card)] border border-dashed border-line bg-surface/60 p-4 text-sm text-muted">
          Takip ettiğin kişilerin son paylaşımları burada görünecek.{" "}
          <Link href="/topluluk" className="font-semibold text-accent">
            Topluluğa göz at
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {posts.map((post) => {
            const display = post.repostOf ?? post;
            const handle = display.author.username ?? "kullanıcı";
            return (
              <li key={post.id}>
                <Link
                  href={`/topluluk/gonderi/${display.id}`}
                  className="block rounded-[var(--radius-card)] border border-line bg-surface p-3 shadow-sm transition-colors hover:border-line-strong hover:bg-surface-2"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                      {handle.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="font-semibold">@{handle}</span>
                    {post.repostOf ? (
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Repeat2 className="size-3.5" aria-hidden="true" />
                        yeniden paylaştı
                      </span>
                    ) : null}
                    <span className="ml-auto shrink-0 text-xs text-muted">{relativeTimeTr(display.createdAt)}</span>
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[0.95rem] leading-snug">
                    {display.body || "(medya)"}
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
