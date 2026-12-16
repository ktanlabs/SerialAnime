"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Quote,
  Repeat2,
  Share,
  Trash2,
} from "lucide-react";
import { POST_MAX_LENGTH, applyOptimisticDelta, relativeTimeTr } from "@serialanime/shared";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Avatar } from "@/components/ui/kit";
import { PostText } from "@/components/community/PostText";
import { AnimeShareCard } from "@/components/anime/AnimeShareCard";
import { LinkPreviewCard } from "@/components/share/LinkPreviewCard";
import { ReportButton } from "@/components/moderation/ReportButton";
import { ModerationMenu } from "@/components/moderation/ModerationMenu";
import type { EmbeddedPost, PostDto } from "@/lib/community/posts";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

interface PostCardProps {
  post: PostDto;
  mine: boolean;
  onDeleted?: (id: string) => void;
  onQuoted?: (post: EmbeddedPost) => void;
  variant?: "timeline" | "focus";
}

async function toggle(url: string, active: boolean): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const ACTION =
  "group/act inline-flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted/70 disabled:opacity-50";

/** Beğeni · yeniden paylaşım · alıntı · kaydet · paylaş satırı (X düzeni). */
export function PostActionsStrip({
  post,
  onLike,
  onBookmark,
  onReply,
  onQuote,
  onRepost,
  reposted,
  children,
  wide = false,
}: {
  post: Pick<PostDto, "id" | "author" | "body" | "likeCount" | "replyCount" | "repostCount" | "liked" | "bookmarked">;
  onLike: () => void;
  onBookmark: () => void;
  onReply?: () => void;
  onQuote: () => void;
  onRepost: (next: boolean) => void;
  reposted: boolean;
  children?: React.ReactNode;
  /** Odak gönderide eylem satırı avatarın altına taşar; tam genişlik kullanır. */
  wide?: boolean;
}) {
  const [repostOpen, setRepostOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!repostOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setRepostOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setRepostOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [repostOpen]);

  async function share() {
    const url = `${window.location.origin}/topluluk/gonderi/${post.id}`;
    const title = `${post.author.name} (@${post.author.username ?? "kullanici"})`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: post.body.slice(0, 120), url });
        return;
      } catch {
        // Kullanıcı paylaşımı iptal etti: bağlantı kopyalamaya düşülür.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Pano izni yoksa sessizce geç.
    }
  }

  return (
    <div className={cn("mt-3 flex items-center justify-between gap-2 text-xs", wide && "-ml-[3.25rem]")}>
      {/* Eylemler tek satır kapsüllerde; taşarsa yatay kayar. */}
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
        <button
          type="button"
          onClick={onReply}
          className={cn(ACTION, "hover:text-primary")}
          aria-label={`Yanıtla (${post.replyCount})`}
        >
                      <MessageCircle className="size-[17px]" aria-hidden="true" />
          <span className="tabular-nums">{post.replyCount}</span>
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setRepostOpen((open) => !open)}
            className={cn(ACTION, reposted ? "text-success" : "hover:text-success")}
            aria-haspopup="menu"
            aria-expanded={repostOpen}
            aria-label={`Yeniden paylaş (${post.repostCount})`}
          >
            <Repeat2 className="size-[17px]" aria-hidden="true" />
            <span className="tabular-nums">{post.repostCount}</span>
          </button>

          {repostOpen ? (
            <div
              role="menu"
              className="pop-in absolute bottom-full left-0 z-30 mb-1 w-52 overflow-hidden rounded-surface border border-border bg-card py-1 shadow-float"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setRepostOpen(false);
                  onRepost(!reposted);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-semibold hover:bg-muted"
              >
                <Repeat2 className="size-4" aria-hidden="true" />
                {reposted ? "Yeniden paylaşımı geri al" : "Yeniden paylaş"}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setRepostOpen(false);
                  onQuote();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm font-semibold hover:bg-muted"
              >
                <Quote className="size-4" aria-hidden="true" />
                Alıntıla
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onLike}
          className={cn(ACTION, post.liked ? "text-sakura" : "hover:text-sakura")}
          aria-pressed={post.liked}
          aria-label={`Beğen (${post.likeCount})`}
        >
          <Heart key={String(post.liked)} className={cn("size-[17px]", post.liked && "fill-current pop-in")} aria-hidden="true" />
          <span className="tabular-nums">{post.likeCount}</span>
        </button>

        <button
          type="button"
          onClick={onBookmark}
          className={cn(ACTION, post.bookmarked ? "text-primary" : "hover:text-primary")}
          aria-pressed={post.bookmarked}
          aria-label={post.bookmarked ? "Kaydı kaldır" : "Kaydet"}
        >
          <Bookmark className={cn("size-[17px]", post.bookmarked && "fill-current")} aria-hidden="true" />
        </button>

        <button type="button" onClick={() => void share()} className={cn(ACTION, "hover:text-primary")} aria-label="Bağlantıyı paylaş">
          {copied ? <Check className="size-4 text-success" aria-hidden="true" /> : <Share className="size-4" aria-hidden="true" />}
          <span className="hidden sm:inline">{copied ? "Kopyalandı" : "Paylaş"}</span>
        </button>
      </div>

      <div className="flex items-center gap-1">
        {copied ? <span className="text-xs font-semibold text-success">Kopyalandı</span> : null}
        {children}
      </div>
    </div>
  );
}

/** Alıntılanan ya da yeniden paylaşılan gönderinin özet kartı. */
function QuotedPost({ post }: { post: NonNullable<PostDto["quoteOf"] | PostDto["repostOf"]> }) {
  return (
    <Link
      href={`/topluluk/gonderi/${post.id}`}
      className="mt-2 block rounded-control bg-muted/40 p-3 transition-colors hover:bg-muted/60"
    >
      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.8125rem]">
        <Avatar name={post.author.name || post.author.username || "?"} src={post.author.image} size="sm" className="size-6" />
        <span className="font-semibold text-foreground">{post.author.name}</span>
        <span className="text-muted-foreground">@{post.author.username ?? "kullanici"}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">{relativeTimeTr(post.createdAt)}</span>
      </span>
      <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">{post.body}</p>
    </Link>
  );
}

export function PostCard({ post, mine, onDeleted, onQuoted, variant = "timeline" }: PostCardProps) {
  const isClient = useIsClient();
  const router = useRouter();
  const [state, setState] = useState(post);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Üst gönderi (saf repost ise) — gövde ve yazar oradan gelir.
  const display = state.repostOf ?? state;
  const isPureRepost = state.repostOf !== null;
  const focus = variant === "focus";
  // Sunucu ve istemci aynı metni üretsin diye sabit yerel ayar + UTC.
  const absoluteDate = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(display.createdAt));

  async function like() {
    setError(null);
    const next = !state.liked;
    setState((s) => ({ ...s, liked: next, likeCount: applyOptimisticDelta(s, "likeCount", s.liked, next).likeCount }));
    if (!(await toggle(`/api/posts/${display.id}/like`, next))) {
      setState((s) => ({ ...s, liked: !next, likeCount: applyOptimisticDelta(s, "likeCount", !next, next).likeCount }));
      setError("Kaydedilemedi.");
    }
  }

  async function bookmark() {
    setError(null);
    const next = !state.bookmarked;
    setState((s) => ({ ...s, bookmarked: next }));
    if (!(await toggle(`/api/posts/${display.id}/bookmark`, next))) {
      setState((s) => ({ ...s, bookmarked: !next }));
      setError("Kaydedilemedi.");
    }
  }

  async function repost(next: boolean) {
    setError(null);
    setState((s) => ({ ...s, reposted: next, repostCount: applyOptimisticDelta(s, "repostCount", s.reposted, next).repostCount }));
    if (!(await toggle(`/api/posts/${display.id}/repost`, next))) {
      setState((s) => ({ ...s, reposted: !next, repostCount: applyOptimisticDelta(s, "repostCount", !next, next).repostCount }));
      setError("Kaydedilemedi.");
    }
  }

  async function remove() {
    try {
      const response = await fetch(`/api/posts/${state.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      onDeleted?.(state.id);
    } catch {
      setError("Silinemedi. Tekrar dene.");
    }
  }

  async function saveEdit() {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/posts/${state.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: draft }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setError(
          data.error === "post_empty"
            ? "Gönderi boş olamaz."
            : data.error === "post_too_long"
              ? `Gönderi en fazla ${POST_MAX_LENGTH} karakter olabilir.`
              : data.error === "muted"
                ? "Hesabın susturulduğu için düzenleyemezsin."
                : "Kaydedilemedi. Tekrar dene.",
        );
        return;
      }
      const data = (await response.json()) as { body: string; editedAt: string };
      setState((s) => ({ ...s, body: data.body, editedAt: data.editedAt }));
      setEditing(false);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setSaving(false);
    }
  }

  const length = Array.from(draft).length;

  // Seçenekler gönderinin sağ üst köşesindedir; eylem şeridinde yer kaplamaz.
  const optionsMenu = (
    <details className="relative shrink-0">
      <summary
        aria-label="Gönderi seçenekleri"
        className="grid size-8 cursor-pointer list-none place-items-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&::-webkit-details-marker]:hidden"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </summary>
      <div className="fade-scale absolute right-0 top-9 z-30 w-48 overflow-hidden rounded-surface bg-popover p-1 shadow-float ring-1 ring-foreground/10">
        {mine && !isPureRepost ? (
          <>
            <button
              type="button"
              onClick={() => {
                setDraft(state.body);
                setEditing(true);
              }}
              className="flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-medium hover:bg-muted"
            >
              <Pencil className="size-4" aria-hidden="true" />
              Düzenle
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Sil
            </button>
          </>
        ) : (
          <ReportButton targetType="post" targetId={display.id} />
        )}
        <ModerationMenu
          contentType="post"
          contentId={display.id}
          username={display.author.username}
          onRemoved={() => onDeleted?.(display.id)}
          className="w-full justify-start px-2.5 hover:bg-muted"
        />
      </div>
    </details>
  );

  /** Gövdeye dokunmak gönderi sayfasını açar; iç bağlantı ve düğmeler kendi işini yapar. */
  function onCardClick(event: React.MouseEvent<HTMLElement>) {
    if (focus) return;
    if ((event.target as HTMLElement).closest("a,button,summary,details,textarea,input,label")) return;
    router.push(`/topluluk/gonderi/${display.id}`);
  }

  return (
    <>
      <article
        onClick={onCardClick}
        className={cn(
          "group relative flex gap-3 transition-colors",
          focus
            ? "px-0 py-1"
            : "cursor-pointer border-b border-border/60 px-3 py-3 hover:bg-muted/25 sm:px-4 sm:py-3.5",
          !editing && !focus && "hover:bg-muted/25",
        )}
      >
        {/* Avatar, hemen yanındaki ad bağlantısıyla aynı yere gider; klavye sırasını
            ikiye katlamamak için odak dışı ama erişilebilir bir adı var. */}
        <Link
          href={`/u/${display.author.username ?? ""}`}
          className="shrink-0"
          tabIndex={-1}
          aria-label={`${display.author.name} profili`}
        >
          <Avatar name={display.author.name || display.author.username || "?"} src={display.author.image} size="md" />
        </Link>

        <div className="min-w-0 flex-1">
          {isPureRepost ? (
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Repeat2 className="size-3.5" aria-hidden="true" />@{state.author.username ?? "kullanıcı"} yeniden paylaştı
            </p>
          ) : null}

          {editing ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">@{display.author.username ?? "kullanıcı"}</span>
              <label className="sr-only" htmlFor={`edit-post-${state.id}`}>
                Gönderiyi düzenle
              </label>
              <textarea
                id={`edit-post-${state.id}`}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                rows={4}
                className="w-full resize-y rounded-control border border-border bg-card p-3 text-base text-foreground outline-none focus:border-primary"
              />
              <div className="flex items-center justify-between gap-2">
                <span className={cn("text-xs tabular-nums", length > POST_MAX_LENGTH ? "text-destructive" : "text-muted-foreground")}>
                  {length} / {POST_MAX_LENGTH}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setDraft(state.body);
                      setError(null);
                    }}
                    className="h-9 rounded-control px-4 text-sm font-semibold text-muted-foreground hover:bg-muted"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="button"
                    disabled={saving || draft.trim().length === 0 || length > POST_MAX_LENGTH}
                    onClick={() => void saveEdit()}
                    className="h-9 rounded-control bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50"
                  >
                    {saving ? "Kaydediliyor…" : "Kaydet"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 items-baseline gap-1 text-[0.9375rem] leading-tight">
                <Link href={`/u/${display.author.username ?? ""}`} className="min-w-0 truncate font-bold hover:underline">
                  {display.author.name}
                </Link>
                <span className="min-w-0 truncate text-muted-foreground">@{display.author.username ?? "kullanici"}</span>
                <span className="shrink-0 text-muted-foreground" aria-hidden="true">
                  ·
                </span>
                {/* Zaman damgası istemcide göreli yazılır (sunucu/istemci saati farkı
                    metni kaydırmasın). Bu yüzden bağlantı sunucu HTML'inde boş kalıyordu:
                    erişilebilir adı her zaman sabit, UTC'ye göre biçimlenen tarihten gelir. */}
                <Link
                  href={`/topluluk/gonderi/${display.id}`}
                  aria-label={`Gönderiyi aç — ${absoluteDate}`}
                  className="shrink-0 text-muted-foreground hover:underline"
                >
                  <time dateTime={display.createdAt}>{isClient ? relativeTimeTr(display.createdAt) : ""}</time>
                </Link>
                {display.editedAt ? <span className="shrink-0 text-muted-foreground">· düzenlendi</span> : null}
                <span className="ml-auto shrink-0">{optionsMenu}</span>
              </div>

              {/* Gövde düz metin + etiket/bahsetme bağlantıları; başlıktaki zaman damgası gönderiye götürür. */}
              <div className="mt-0.5">
                <PostText
                  body={display.body}
                  className={cn(
                    "whitespace-pre-wrap break-words leading-relaxed",
                    focus ? "text-[1.0625rem]" : "text-[0.9375rem]",
                  )}
                />
                {display.anime ? <AnimeShareCard anime={display.anime} /> : null}
                <LinkPreviewCard text={display.body} />
              </div>

              {state.quoteOf ? <QuotedPost post={state.quoteOf} /> : null}

              <PostActionsStrip
                post={{
                  ...display,
                  likeCount: state.likeCount,
                  replyCount: state.replyCount,
                  repostCount: state.repostCount,
                  liked: state.liked,
                  bookmarked: state.bookmarked,
                }}
                reposted={state.reposted}
                wide={focus}
                onLike={() => void like()}
                onBookmark={() => void bookmark()}
                onRepost={(next) => void repost(next)}
                onQuote={() => onQuoted?.(display)}
                onReply={() => router.push(`/topluluk/gonderi/${display.id}#yanitla`)}
              />
            </>
          )}

          {error ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      </article>

      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="Gönderi silinsin mi?"
        description="Gönderi akıştan ve yanıtlardan kaldırılır. Bu işlem geri alınamaz."
        confirmLabel="Sil"
        onConfirm={() => {
          setConfirmingDelete(false);
          void remove();
        }}
      />
    </>
  );
}
