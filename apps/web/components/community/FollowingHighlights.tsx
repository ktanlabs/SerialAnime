import Link from "next/link";
import { relativeTimeTr } from "@serialanime/shared";
import type { PostDto } from "@/lib/community/posts";

/** Ana sayfa: takip ettiklerinin son gönderileri (kısa liste, tam kart yerine özet). */
export function FollowingHighlights({ posts }: { posts: PostDto[] }) {
  return (
    <section aria-label="Takip ettiklerin">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Takip ettiklerin</h2>
        <Link href="/topluluk" className="text-sm font-semibold text-accent">
          Topluluğa git
        </Link>
      </div>
      {posts.length === 0 ? (
        <p className="mt-3 rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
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
            return (
              <li key={post.id} className="rounded-card border border-line bg-surface p-3">
                <Link href={`/topluluk/gonderi/${display.id}`} className="block">
                  <span className="flex items-center gap-2 text-sm">
                    <span className="font-semibold">@{display.author.username ?? "kullanıcı"}</span>
                    {post.repostOf ? <span className="text-muted">yeniden paylaştı</span> : null}
                    <span className="text-muted">· {relativeTimeTr(display.createdAt)}</span>
                  </span>
                  <span className="mt-1 line-clamp-2 block text-[0.95rem] leading-snug">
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
