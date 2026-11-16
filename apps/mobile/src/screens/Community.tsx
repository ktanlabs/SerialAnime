import { useState } from "react";
import { PenLine } from "lucide-react";
import { api, apiWrite, invalidate, useQuery, useSession, type PostDto } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { PostCard } from "../components/PostCard";
import { EmptyState } from "@serialanime/app-core";
import { ErrorState, errorText, Screen, Sheet } from "../components/ui";

const MAX_LENGTH = 500;

/**
 * Topluluk akışı: sitenin `/topluluk` sayfasıyla aynı uç (`/api/posts`).
 * Yeni gönderi ve yanıtlar aynı uca gider; başarılı yazmadan sonra akış tazelenir.
 */
export function CommunityScreen() {
  const { features, signedIn } = useSession();
  const [pages, setPages] = useState<PostDto[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const query = useQuery(cursor === null ? "timeline" : `timeline:${cursor}`, () => api.timeline(cursor), { maxAgeMs: 15_000 });

  const [composerOpen, setComposerOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<PostDto | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const firstPage = query.data?.posts ?? [];
  const posts = [...firstPage, ...pages];
  const nextCursor = pages.length > 0 ? cursor : (query.data?.nextCursor ?? null);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api.timeline(nextCursor);
      setPages((current) => [...current, ...page.posts]);
      setCursor(page.nextCursor);
    } catch {
      /* sonraki denemede tekrar */
    } finally {
      setLoadingMore(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (body.length === 0 || sending) return;
    setSending(true);
    setFormError(null);
    try {
      await apiWrite.createPost(body, replyTo?.id);
      setText("");
      setReplyTo(null);
      setComposerOpen(false);
      setPages([]);
      setCursor(null);
      invalidate("timeline");
      query.refresh();
    } catch (value) {
      setFormError(errorText(value));
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen>
      <AppBar
        title="Topluluk"
        subtitle="Sitenin akışı"
        actions={
          <button
            type="button"
            className="icon-btn press"
            aria-label="Gönderi yaz"
            disabled={!signedIn || !features.postsEnabled}
            onClick={() => {
              setReplyTo(null);
              setComposerOpen(true);
            }}
          >
            <PenLine size={19} />
          </button>
        }
      />

      {!features.postsEnabled ? <p className="announce">Topluluk gönderileri sitede geçici olarak kapalı.</p> : null}

      {query.error && !query.data ? <ErrorState error={query.error} onRetry={query.refresh} /> : null}
      {query.loading && !query.data ? <p className="muted">Akış yükleniyor…</p> : null}

      {query.data && posts.length === 0 ? <EmptyState title="Akış boş" description="İlk gönderiyi sen paylaş." /> : null}

      <div className="posts">
        {posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onReply={(target) => {
              setReplyTo(target);
              setComposerOpen(true);
            }}
          />
        ))}
      </div>

      {nextCursor ? (
        <button type="button" className="btn btn--ghost btn--block press" onClick={() => void loadMore()} disabled={loadingMore}>
          {loadingMore ? "Yükleniyor…" : "Daha fazla"}
        </button>
      ) : null}

      <Sheet
        open={composerOpen}
        title={replyTo ? "Yanıtla" : "Yeni gönderi"}
        onClose={() => {
          setComposerOpen(false);
          setReplyTo(null);
        }}
      >
        {replyTo ? (
          <blockquote className="post__quote">
            <span>@{replyTo.author.username ?? replyTo.author.name}</span>
            <p>{replyTo.body}</p>
          </blockquote>
        ) : null}
        <form className="composer" onSubmit={submit}>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={5}
            maxLength={MAX_LENGTH}
            placeholder="Ne izledin, ne düşünüyorsun?"
            autoFocus
          />
          <div className="composer__foot">
            <span className="muted tabular">
              {text.length}/{MAX_LENGTH}
            </span>
            <button type="submit" className="btn btn--primary press" disabled={sending || text.trim().length === 0}>
              {sending ? "Gönderiliyor…" : "Paylaş"}
            </button>
          </div>
          {formError ? <p className="auth__error">{formError}</p> : null}
        </form>
        <p className="muted">Gönderiler sitenin kurallarına tabidir; spoiler için uyarı ekle.</p>
      </Sheet>
    </Screen>
  );
}
