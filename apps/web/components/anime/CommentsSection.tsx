"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { COMMENT_MAX_LENGTH, relativeTimeTr } from "@serialanime/shared";
import { ReportButton } from "@/components/moderation/ReportButton";
import type { CommentNode } from "@/lib/community/comments";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

interface CommentsSectionProps {
  animeId: number;
  /** null → animenin geneli; sayı → o bölümün yorumları. */
  episode: number | null;
}

const ERRORS: Record<string, string> = {
  unauthorized: "Yorum yazmak için giriş yapmalısın.",
  muted: "Şu an susturulmuş durumdasın, yeni içerik paylaşamazsın.",
  rate_limited: "Çok hızlı yorum yazıyorsun. Biraz bekleyip tekrar dene.",
  feature_disabled: "Yorum yazma şu an geçici olarak kapalı. Daha sonra tekrar dene.",
  comment_empty: "Yorum boş olamaz.",
  comment_too_long: `Yorum en fazla ${COMMENT_MAX_LENGTH} karakter olabilir.`,
  parent_invalid: "Yanıt verdiğin yorum artık yok.",
  not_found: "Bu içeriğe yorum yapılamıyor.",
};
const GENERIC_ERROR = "Bir şeyler ters gitti. Lütfen tekrar dene.";

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; comments: CommentNode[]; signedIn: boolean };

export function CommentsSection({ animeId, episode }: CommentsSectionProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const query = new URLSearchParams({ animeId: String(animeId) });
      if (episode !== null) query.set("episode", String(episode));
      const response = await fetch(`/api/comments?${query.toString()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as { comments: CommentNode[]; signedIn: boolean };
      setState({ status: "ready", comments: data.comments, signedIn: data.signedIn });
    } catch {
      setState({ status: "error" });
    }
  }, [animeId, episode]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-label="Yorumlar" className="flex flex-col gap-4">
      <h2 className="font-display text-xl font-semibold">Yorumlar</h2>

      {state.status === "loading" ? (
        <div className="h-24 animate-pulse rounded-card bg-surface-2" role="status" aria-label="Yorumlar yükleniyor" />
      ) : null}

      {state.status === "error" ? (
        <div role="alert" className="rounded-card border border-line bg-surface p-4 text-sm">
          <p className="text-danger">Yorumlar yüklenemedi.</p>
          <button type="button" onClick={() => void load()} className="mt-2 font-semibold text-accent">
            Tekrar dene
          </button>
        </div>
      ) : null}

      {state.status === "ready" ? (
        <>
          {state.signedIn ? (
            <Composer
              animeId={animeId}
              episode={episode}
              parentId={null}
              placeholder="Ne düşünüyorsun?"
              onPosted={() => void load()}
            />
          ) : (
            <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
              Yorum yazmak için{" "}
              <Link href="/giris" className="font-semibold text-accent">
                giriş yap
              </Link>
              .
            </p>
          )}

          {state.comments.length === 0 ? (
            <p className="text-sm text-muted">Henüz yorum yok. İlk yorumu sen yaz.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {state.comments.map((node) => (
                <CommentItem
                  key={node.id}
                  node={node}
                  animeId={animeId}
                  episode={episode}
                  signedIn={state.signedIn}
                  replyingTo={replyingTo}
                  setReplyingTo={setReplyingTo}
                  onChanged={() => void load()}
                />
              ))}
            </ul>
          )}
        </>
      ) : null}
    </section>
  );
}

interface ComposerProps {
  animeId: number;
  episode: number | null;
  parentId: string | null;
  placeholder: string;
  onPosted: () => void;
  onCancel?: () => void;
}

function Composer({ animeId, episode, parentId, placeholder, onPosted, onCancel }: ComposerProps) {
  const [text, setText] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const length = Array.from(text).length;
  const tooLong = length > COMMENT_MAX_LENGTH;
  const canSubmit = text.trim().length > 0 && !tooLong && !posting;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    setPosting(true);
    setError(null);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId, episode, parentId, body: text, isSpoiler: spoiler }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setText("");
      setSpoiler(false);
      onPosted();
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label className="sr-only" htmlFor={`composer-${parentId ?? "root"}`}>
        Yorum
      </label>
      <textarea
        id={`composer-${parentId ?? "root"}`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={parentId ? 2 : 3}
        placeholder={placeholder}
        className="w-full resize-y rounded-xl border border-line bg-surface p-3 text-fg outline-none placeholder:text-muted focus:border-accent"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={spoiler}
            onChange={(event) => setSpoiler(event.target.checked)}
            className="size-5 accent-[var(--accent)]"
          />
          Spoiler içeriyor
        </label>
        <span className={cn("text-xs tabular-nums", tooLong ? "text-danger" : "text-muted")}>
          {length} / {COMMENT_MAX_LENGTH}
        </span>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={!canSubmit}
          className="h-11 rounded-full bg-accent px-6 font-semibold text-accent-fg disabled:opacity-50"
        >
          {posting ? "Gönderiliyor…" : parentId ? "Yanıtla" : "Yorum yap"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="h-11 rounded-full bg-surface-2 px-5 font-semibold">
            Vazgeç
          </button>
        ) : null}
      </div>
    </form>
  );
}

interface CommentItemProps {
  node: CommentNode;
  animeId: number;
  episode: number | null;
  signedIn: boolean;
  replyingTo: string | null;
  setReplyingTo: (id: string | null) => void;
  onChanged: () => void;
}

function CommentItem({ node, animeId, episode, signedIn, replyingTo, setReplyingTo, onChanged }: CommentItemProps) {
  const isClient = useIsClient();
  const [revealed, setRevealed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [liked, setLiked] = useState(node.likedByMe);
  const [likeCount, setLikeCount] = useState(node.likeCount);
  const [likeBusy, setLikeBusy] = useState(false);
  useEffect(() => {
    setLiked(node.likedByMe);
    setLikeCount(node.likeCount);
  }, [node.likedByMe, node.likeCount]);

  async function toggleLike() {
    if (likeBusy) return;
    const nextLiked = !liked;
    setLikeBusy(true);
    setLiked(nextLiked); // iyimser güncelleme; hata olursa geri alınır
    setLikeCount((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    try {
      const response = await fetch("/api/comments/like", {
        method: nextLiked ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: node.id }),
      });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as { likeCount?: number };
      if (typeof data.likeCount === "number") setLikeCount(data.likeCount);
    } catch {
      setLiked(!nextLiked);
      setLikeCount((count) => Math.max(0, count + (nextLiked ? -1 : 1)));
    } finally {
      setLikeBusy(false);
    }
  }

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(node.body);
  const [editSpoiler, setEditSpoiler] = useState(node.isSpoiler);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveEdit() {
    setSaving(true);
    setEditError(null);
    try {
      const response = await fetch("/api/comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: node.id, body: editText, isSpoiler: editSpoiler }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setEditError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setEditing(false);
      onChanged();
    } catch {
      setEditError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleteError(false);
    try {
      const response = await fetch(`/api/comments?id=${encodeURIComponent(node.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error(String(response.status));
      onChanged();
    } catch {
      setDeleteError(true);
    }
  }

  const hidden = node.isSpoiler && !revealed;

  return (
    <li className={cn(node.depth > 0 && "border-l-2 border-line pl-3")}>
      {node.deleted ? (
        <p className="text-sm italic text-muted">Bu yorum silindi.</p>
      ) : (
        <article>
          <header className="flex items-baseline gap-2 text-sm">
            <span className="font-semibold">@{node.author?.username ?? "kullanıcı"}</span>
            <span className="text-xs text-muted">
              {isClient ? relativeTimeTr(node.createdAt) : ""}
              {node.editedAt ? " · düzenlendi" : ""}
            </span>
          </header>

          {editing ? (
            <div className="mt-1 flex flex-col gap-2">
              <label className="sr-only" htmlFor={`edit-${node.id}`}>
                Yorumu düzenle
              </label>
              <textarea
                id={`edit-${node.id}`}
                value={editText}
                onChange={(event) => setEditText(event.target.value)}
                rows={3}
                className="w-full resize-y rounded-xl border border-line bg-surface p-3 text-fg outline-none focus:border-accent"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" checked={editSpoiler} onChange={(event) => setEditSpoiler(event.target.checked)} className="size-5 accent-[var(--accent)]" />
                  Spoiler içeriyor
                </label>
                <span className={cn("text-xs tabular-nums", editText.length > COMMENT_MAX_LENGTH ? "text-danger" : "text-muted")}>
                  {editText.length} / {COMMENT_MAX_LENGTH}
                </span>
              </div>
              {editError ? (
                <p role="alert" className="text-sm text-danger">
                  {editError}
                </p>
              ) : null}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving || editText.trim().length === 0 || editText.length > COMMENT_MAX_LENGTH}
                  onClick={() => void saveEdit()}
                  className="h-11 rounded-full bg-accent px-6 font-semibold text-accent-fg disabled:opacity-50"
                >
                  {saving ? "Kaydediliyor…" : "Kaydet"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setEditError(null);
                    setEditText(node.body);
                    setEditSpoiler(node.isSpoiler);
                  }}
                  className="h-11 rounded-full bg-surface-2 px-5 font-semibold"
                >
                  Vazgeç
                </button>
              </div>
            </div>
          ) : hidden ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="mt-1 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm text-muted"
            >
              Bu yorum spoiler içeriyor. Göstermek için dokun.
            </button>
          ) : (
            <p className="mt-1 whitespace-pre-line break-words text-[0.95rem] leading-relaxed">{node.body}</p>
          )}

          <div className="mt-1 flex items-center gap-1 text-sm">
            {signedIn ? (
              <button
                type="button"
                onClick={() => void toggleLike()}
                aria-pressed={liked}
                aria-label={liked ? "Beğeniyi geri al" : "Beğen"}
                className={cn("flex min-h-11 items-center gap-1 rounded-full px-3 font-semibold", liked ? "text-accent" : "text-muted hover:text-fg")}
              >
                <Heart className="size-4" aria-hidden="true" fill={liked ? "currentColor" : "none"} />
                {likeCount > 0 ? <span className="tabular-nums">{likeCount}</span> : null}
              </button>
            ) : likeCount > 0 ? (
              <span className="flex min-h-11 items-center gap-1 px-3 text-muted">
                <Heart className="size-4" aria-hidden="true" />
                <span className="tabular-nums">{likeCount}</span>
                <span className="sr-only">beğeni</span>
              </span>
            ) : null}
            {signedIn ? (
              <button
                type="button"
                onClick={() => setReplyingTo(replyingTo === node.id ? null : node.id)}
                className="min-h-11 rounded-full px-3 font-semibold text-muted hover:text-fg"
              >
                Yanıtla
              </button>
            ) : null}
            {!node.mine && signedIn ? <ReportButton targetType="comment" targetId={node.id} /> : null}
            {node.mine && !editing ? (
              <button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-full px-3 font-semibold text-muted hover:text-fg">
                Düzenle
              </button>
            ) : null}
            {node.mine ? (
              confirmingDelete ? (
                <>
                  <button type="button" onClick={() => void remove()} className="min-h-11 rounded-full px-3 font-semibold text-danger">
                    Evet, sil
                  </button>
                  <button type="button" onClick={() => setConfirmingDelete(false)} className="min-h-11 rounded-full px-3 font-semibold text-muted">
                    Vazgeç
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="min-h-11 rounded-full px-3 font-semibold text-muted hover:text-danger"
                >
                  Sil
                </button>
              )
            ) : null}
          </div>
          {deleteError ? (
            <p role="alert" className="text-sm text-danger">
              Silinemedi. Tekrar dene.
            </p>
          ) : null}
        </article>
      )}

      {replyingTo === node.id ? (
        <div className="mt-2">
          <Composer
            animeId={animeId}
            episode={episode}
            parentId={node.id}
            placeholder={`@${node.author?.username ?? "kullanıcı"} kişisine yanıt`}
            onPosted={() => {
              setReplyingTo(null);
              onChanged();
            }}
            onCancel={() => setReplyingTo(null)}
          />
        </div>
      ) : null}

      {node.replies.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-3">
          {node.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              node={reply}
              animeId={animeId}
              episode={episode}
              signedIn={signedIn}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              onChanged={onChanged}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
