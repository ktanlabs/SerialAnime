"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Heart, Loader2, Lock, MessageSquare, MoreHorizontal, Pencil, Reply, Send, ShieldAlert, Trash2 } from "lucide-react";
import { useInteractionLock } from "@/components/system/AccountStatusProvider";
import { COMMENT_MAX_LENGTH, relativeTimeTr } from "@serialanime/shared";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ReportButton } from "@/components/moderation/ReportButton";
import { ModerationMenu } from "@/components/moderation/ModerationMenu";
import type { CommentNode } from "@/lib/community/comments";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";
import { requestQuestCheck } from "@/lib/core/quest-events";

interface CommentsSectionProps {
  animeId: number;
  /** null → animenin geneli; sayı → o bölümün yorumları. */
  episode: number | null;
  /** Composer avatarı için izleyici görseli. */
  viewerImage?: string | null;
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

function countComments(nodes: CommentNode[]): number {
  return nodes.reduce((total, node) => total + (node.deleted ? 0 : 1) + countComments(node.replies), 0);
}

export function CommentsSection({ animeId, episode, viewerImage = null }: CommentsSectionProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [sort, setSort] = useState<"newest" | "liked">("newest");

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
    // Bir sonraki görevde başlatılır: efekt gövdesinde doğrudan durum yazılmaz.
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const total = state.status === "ready" ? countComments(state.comments) : 0;
  const sortedComments =
    state.status === "ready"
      ? sort === "liked"
        ? state.comments.slice().sort((left, right) => right.likeCount - left.likeCount)
        : state.comments
      : [];

  return (
    <section aria-label="Yorumlar" className="flex flex-col gap-4">

      {state.status === "loading" ? (
        <div className="space-y-2" role="status" aria-label="Yorumlar yükleniyor">
          <div className="h-24 animate-pulse rounded-surface bg-muted" />
          <div className="h-16 animate-pulse rounded-surface bg-muted" />
        </div>
      ) : null}

      {state.status === "error" ? (
        <div role="alert" className="rounded-surface border border-border bg-card p-4 text-sm">
          <p className="text-destructive">Yorumlar yüklenemedi.</p>
          <button type="button" onClick={() => void load()} className="mt-2 font-semibold text-primary">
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
              placeholder="Yorumunu yaz..."
              viewerImage={viewerImage}
              onPosted={() => void load()}
            />
          ) : (
            <p className="rounded-surface border border-dashed border-border bg-card p-4 text-sm text-muted-foreground">
              Yorum yazmak için{" "}
              <Link href="/giris" className="font-semibold text-primary">
                giriş yap
              </Link>
              .
            </p>
          )}

          {state.comments.length === 0 ? (
            <div className="rounded-surface border bg-card px-4 py-8 text-center">
              <MessageSquare className="mx-auto size-5 text-muted-foreground" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold">Henüz yorum yok</p>
              <p className="mt-0.5 text-xs text-muted-foreground">İlk yorumu sen yaz, tartışmayı başlat.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-bold tracking-[-0.02em] tabular-nums">{total} Yorum</h2>
                <div className="flex items-center gap-1.5" role="group" aria-label="Yorum sırası">
                  <button
                    type="button"
                    onClick={() => setSort("newest")}
                    aria-pressed={sort === "newest"}
                    className="chip"
                  >
                    En Yeni
                  </button>
                  <button
                    type="button"
                    onClick={() => setSort("liked")}
                    aria-pressed={sort === "liked"}
                    className="chip"
                  >
                    En Beğenilen
                  </button>
                </div>
              </div>
              <ul className="flex flex-col gap-2.5">
              {sortedComments.map((node) => (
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
            </>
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
  viewerImage?: string | null;
}

function Composer({ animeId, episode, parentId, placeholder, onPosted, onCancel, viewerImage = null }: ComposerProps) {
  const lock = useInteractionLock();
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
      requestQuestCheck();
      onPosted();
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setPosting(false);
    }
  }

  if (lock.locked) {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-surface border border-dashed border-border bg-muted/40 p-3.5 text-sm text-muted-foreground"
      >
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">Yorum yazma kilitli</p>
          <p className="mt-0.5 text-xs leading-relaxed">{lock.reason} Kısıt kalkınca tekrar yorum yazabilirsin.</p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className={cn("rounded-surface border p-3.5", parentId ? "bg-secondary/40" : "bg-card")}
    >
      {parentId ? null : <p className="text-sm font-semibold">Yeni Yorum Yaz</p>}

      <div className={cn("flex items-start gap-2.5", parentId ? "" : "mt-2.5")}>
        <span
          aria-hidden="true"
          className="mt-0.5 grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-muted-foreground"
        >
          {viewerImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- 36px composer avatarı
            <img src={viewerImage} alt="" className="size-full object-cover" />
          ) : (
            "S"
          )}
        </span>

        <label className="sr-only" htmlFor={`composer-${parentId ?? "root"}`}>
          Yorum
        </label>
        <textarea
          id={`composer-${parentId ?? "root"}`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={2}
          placeholder={placeholder}
          className="field min-h-11 min-w-0 flex-1 resize-y rounded-surface px-4 py-2.5 text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring"
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSpoiler((value) => !value)}
          aria-pressed={spoiler}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-xs font-semibold transition-colors",
            spoiler
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-secondary",
          )}
        >
          <ShieldAlert className="size-3.5" aria-hidden="true" />
          {spoiler ? "Spoiler açık" : "Spoiler"}
        </button>
        <span className={cn("text-xs tabular-nums", tooLong ? "text-destructive" : "text-muted-foreground")}>
          {length} / {COMMENT_MAX_LENGTH}
        </span>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-control px-3 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            Vazgeç
          </button>
        ) : null}
        <button
          type="submit"
          disabled={!canSubmit}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-control bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground transition-opacity disabled:opacity-40"
        >
          {posting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
          {posting ? "Gönderiliyor" : parentId ? "Yanıtla" : "Gönder"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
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
  // Beğeni durumu sunucu verisinden türetilir; iyimser dokunuş ayrı bir katmanda tutulur.
  const [likeOverride, setLikeOverride] = useState<{ liked: boolean; count: number } | null>(null);
  const liked = likeOverride?.liked ?? node.likedByMe;
  const likeCount = likeOverride?.count ?? node.likeCount;
  const [likeBusy, setLikeBusy] = useState(false);

  async function toggleLike() {
    if (likeBusy) return;
    const baseLiked = likeOverride?.liked ?? node.likedByMe;
    const baseCount = likeOverride?.count ?? node.likeCount;
    const nextLiked = !baseLiked;
    setLikeBusy(true);
    setLikeOverride({ liked: nextLiked, count: Math.max(0, baseCount + (nextLiked ? 1 : -1)) });
    try {
      const response = await fetch("/api/comments/like", {
        method: nextLiked ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: node.id }),
      });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as { likeCount?: number };
      if (typeof data.likeCount === "number") setLikeOverride({ liked: nextLiked, count: data.likeCount });
    } catch {
      setLikeOverride({ liked: baseLiked, count: baseCount });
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
  const username = node.author?.username ?? "kullanıcı";
  const initial = username.charAt(0).toLocaleUpperCase("tr");

  return (
    <li className={cn(node.depth > 0 && "ml-3 border-l-2 border-border pl-3 sm:ml-5")}>
      {node.deleted ? (
        <p className="rounded-surface border border-dashed border-border px-3 py-2 text-sm italic text-muted-foreground">Bu yorum silindi.</p>
      ) : (
        <article className="rounded-surface border bg-card p-3.5 transition-colors hover:border-foreground/25">
          <div className="flex items-start gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-semibold uppercase text-muted-foreground" aria-hidden="true">
              {node.author?.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- 32px yorum avatarı
                <img src={node.author.image} alt="" className="size-full object-cover" loading="lazy" />
              ) : (
                initial
              )}
            </span>
            <div className="min-w-0 flex-1">
              <header className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <Link href={`/u/${encodeURIComponent(username)}`} className="truncate text-[0.9375rem] font-semibold hover:underline">
                  {username}
                </Link>
                <span className="text-[0.68rem] text-muted-foreground">
                  {isClient ? relativeTimeTr(node.createdAt) : ""}
                  {node.editedAt ? " · düzenlendi" : ""}
                </span>
              </header>

              {editing ? (
                <div className="mt-1.5 flex flex-col gap-2">
                  <label className="sr-only" htmlFor={`edit-${node.id}`}>
                    Yorumu düzenle
                  </label>
                  <textarea
                    id={`edit-${node.id}`}
                    value={editText}
                    onChange={(event) => setEditText(event.target.value)}
                    rows={4}
                    className="field min-h-24 w-full resize-y rounded-control px-3 py-2.5 text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setEditSpoiler((value) => !value)}
                      aria-pressed={editSpoiler}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 rounded-control border px-3 text-xs font-semibold transition-colors",
                        editSpoiler
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary",
                      )}
                    >
                      <ShieldAlert className="size-3.5" aria-hidden="true" />
                      {editSpoiler ? "Spoiler açık" : "Spoiler"}
                    </button>
                    <span className={cn("text-xs tabular-nums", editText.length > COMMENT_MAX_LENGTH ? "text-destructive" : "text-muted-foreground")}>
                      {editText.length} / {COMMENT_MAX_LENGTH}
                    </span>
                  </div>
                  {editError ? (
                    <p role="alert" className="text-sm text-destructive">
                      {editError}
                    </p>
                  ) : null}
                  <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false);
                        setEditError(null);
                        setEditText(node.body);
                        setEditSpoiler(node.isSpoiler);
                      }}
                      className="h-9 rounded-control px-3.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      disabled={saving || editText.trim().length === 0 || editText.length > COMMENT_MAX_LENGTH}
                      onClick={() => void saveEdit()}
                      className="h-9 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      {saving ? "Kaydediliyor…" : "Kaydet"}
                    </button>
                  </div>
                </div>
              ) : hidden ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="mt-1.5 flex items-center gap-1.5 rounded-surface bg-muted px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
                  Spoiler içeriyor. Göstermek için dokun.
                </button>
              ) : (
                <p className="mt-1 whitespace-pre-line break-words text-[0.93rem] leading-relaxed">{node.body}</p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                {signedIn ? (
                  <button
                    type="button"
                    onClick={() => void toggleLike()}
                    aria-pressed={liked}
                    aria-label={liked ? "Beğeniyi geri al" : "Beğen"}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-control border px-3 transition-colors",
                      liked
                        ? "border-sakura/40 text-sakura"
                        : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Heart className="size-3.5" aria-hidden="true" fill={liked ? "currentColor" : "none"} />
                    {likeCount > 0 ? <span className="tabular-nums">{likeCount}</span> : null}
                  </button>
                ) : likeCount > 0 ? (
                  <span className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border px-3 text-muted-foreground">
                    <Heart className="size-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{likeCount}</span>
                  </span>
                ) : null}

                {signedIn ? (
                  <button
                    type="button"
                    onClick={() => setReplyingTo(replyingTo === node.id ? null : node.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border px-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Reply className="size-3.5" aria-hidden="true" />
                    Yanıtla
                  </button>
                ) : null}

                <details className="group/menu relative ml-auto">
                  <summary
                    aria-label="Yorum seçenekleri"
                    className="grid size-8 cursor-pointer list-none place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&::-webkit-details-marker]:hidden"
                  >
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                  </summary>
                  <div className="absolute right-0 top-full z-30 mt-1 w-48 overflow-hidden rounded-surface border border-border bg-popover p-1 shadow-float">
                    {node.mine ? (
                      <>
                        <button
                          type="button"
                          onClick={(event) => {
                            (event.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open");
                            setEditing(true);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-secondary"
                        >
                          <Pencil className="size-4 text-muted-foreground" aria-hidden="true" />
                          Düzenle
                        </button>
                        <div className="my-1 h-px bg-border" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={(event) => {
                            (event.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open");
                            setConfirmingDelete(true);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                          Sil
                        </button>
                      </>
                    ) : signedIn ? (
                      <div className="p-1">
                        <ReportButton targetType="comment" targetId={node.id} />
                      </div>
                    ) : null}
                    {signedIn ? (
                      <div className="p-1">
                        <ModerationMenu
                          contentType="comment"
                          contentId={node.id}
                          username={node.author?.username ?? undefined}
                          onRemoved={() => onChanged()}
                          className="w-full justify-start px-2.5 hover:bg-secondary"
                        />
                      </div>
                    ) : null}
                  </div>
                </details>
              </div>

              <ConfirmDialog
                open={confirmingDelete}
                onOpenChange={setConfirmingDelete}
                title="Yorum silinsin mi?"
                description="Bu yorum kalıcı olarak kaldırılır. Yanıtları varsa silinmiş olarak görünür."
                confirmLabel="Sil"
                onConfirm={() => {
                  setConfirmingDelete(false);
                  void remove();
                }}
              />

              {deleteError ? (
                <p role="alert" className="text-xs text-destructive">
                  Silinemedi. Tekrar dene.
                </p>
              ) : null}
            </div>
          </div>
        </article>
      )}

      {replyingTo === node.id ? (
        <div className="mt-2">
          <Composer
            animeId={animeId}
            episode={episode}
            parentId={node.id}
            placeholder={`@${username} kişisine yanıt`}
            onPosted={() => {
              setReplyingTo(null);
              onChanged();
            }}
            onCancel={() => setReplyingTo(null)}
          />
        </div>
      ) : null}

      {node.replies.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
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
