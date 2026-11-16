import { useState } from "react";
import { Bookmark, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { apiWrite, invalidate, useSession, type PostDto } from "@serialanime/app-core";
import { Avatar, timeAgo } from "./ui";

/**
 * Topluluk gönderisi. Beğeni/kaydetme sitenin `/api/posts/[id]/{like,bookmark}` uçlarını
 * çağırır (`{ active }` gövdesi); yanıt sonrası akış tazelenir.
 */
export function PostCard({ post, onReply }: { post: PostDto; onReply?: (post: PostDto) => void }) {
  const { signedIn } = useSession();
  const [busy, setBusy] = useState<null | "like" | "bookmark">(null);
  const [local, setLocal] = useState({
    liked: post.liked,
    bookmarked: post.bookmarked,
    likeCount: post.likeCount,
  });

  async function toggle(kind: "like" | "bookmark") {
    if (!signedIn || busy) return;
    setBusy(kind);
    const next = kind === "like" ? !local.liked : !local.bookmarked;
    if (kind === "like") setLocal((value) => ({ ...value, liked: next, likeCount: value.likeCount + (next ? 1 : -1) }));
    else setLocal((value) => ({ ...value, bookmarked: next }));
    try {
      if (kind === "like") await apiWrite.likePost(post.id, next);
      else await apiWrite.bookmarkPost(post.id, next);
      invalidate("timeline");
    } catch {
      // Sunucu reddederse iyimser durumu geri al.
      setLocal({ liked: post.liked, bookmarked: post.bookmarked, likeCount: post.likeCount });
    } finally {
      setBusy(null);
    }
  }

  const authorName = post.author.username ? `@${post.author.username}` : post.author.name;

  return (
    <article className="post">
      <Avatar name={post.author.name} image={post.author.image} size={38} />
      <div className="post__main">
        <header className="post__head">
          <strong>{authorName}</strong>
          <span className="muted">· {timeAgo(post.createdAt)}</span>
          {post.editedAt ? <span className="muted">· düzenlendi</span> : null}
        </header>
        {post.repostOf ? <p className="post__context">↻ {post.repostOf.author.username ?? post.repostOf.author.name} gönderisini paylaştı</p> : null}
        <p className="post__body">{post.repostOf ? post.repostOf.body : post.body}</p>
        {post.quoteOf ? (
          <blockquote className="post__quote">
            <span>@{post.quoteOf.author.username ?? post.quoteOf.author.name}</span>
            <p>{post.quoteOf.body}</p>
          </blockquote>
        ) : null}
        <footer className="post__actions">
          <button type="button" className={local.liked ? "post__action is-active press" : "post__action press"} onClick={() => void toggle("like")} aria-pressed={local.liked}>
            <Heart size={16} fill={local.liked ? "currentColor" : "none"} /> {local.likeCount}
          </button>
          <button type="button" className="post__action press" onClick={() => onReply?.(post)} disabled={!signedIn}>
            <MessageCircle size={16} /> {post.replyCount}
          </button>
          <span className="post__action post__action--static">
            <Repeat2 size={16} /> {post.repostCount}
          </span>
          <button type="button" className={local.bookmarked ? "post__action is-active press" : "post__action press"} onClick={() => void toggle("bookmark")} aria-pressed={local.bookmarked}>
            <Bookmark size={16} fill={local.bookmarked ? "currentColor" : "none"} />
          </button>
        </footer>
      </div>
    </article>
  );
}
