"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, Heart, MessageCircle, Pencil, Repeat2, Trash2 } from "lucide-react";
import { POST_MAX_LENGTH, applyOptimisticDelta, relativeTimeTr } from "@serialanime/shared";
import { ReportButton } from "@/components/moderation/ReportButton";
import type { PostDto } from "@/lib/community/posts";
import { cn } from "@/lib/core/cn";
import { useIsClient } from "@/lib/core/use-is-client";

interface PostCardProps {
  post: PostDto;
  mine: boolean;
  onDeleted?: (id: string) => void;
  /** Yanıt sayfasında/dizisinde göstermek istemiyorsak (ör. ana gönderi zaten üstte). */
  linkToThread?: boolean;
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

export function PostCard({ post, mine, onDeleted, linkToThread = true }: PostCardProps) {
  const isClient = useIsClient();
  const [state, setState] = useState(post);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [saving, setSaving] = useState(false);

  const original = state.repostOf;
  const display = original ?? state;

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

  async function repost() {
    setError(null);
    const next = !state.reposted;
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

  const editor = (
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
        className="w-full resize-y rounded-xl border border-line bg-surface-2 p-3 text-base text-fg outline-none focus:border-accent"
      />
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-xs tabular-nums", Array.from(draft).length > POST_MAX_LENGTH ? "text-danger" : "text-muted")}>
          {Array.from(draft).length} / {POST_MAX_LENGTH}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setDraft(state.body);
              setError(null);
            }}
            className="h-11 rounded-full bg-surface-2 px-5 text-sm font-semibold"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={saving || draft.trim().length === 0 || Array.from(draft).length > POST_MAX_LENGTH}
            onClick={() => void saveEdit()}
            className="h-11 rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg disabled:opacity-50"
          >
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      </div>
    </div>
  );

  const header = (
    <>
      {state.repostOf ? (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Repeat2 className="size-3.5" aria-hidden="true" />@{state.author.username ?? "kullanıcı"} yeniden paylaştı
        </p>
      ) : null}

      <div className="flex items-baseline gap-2 text-sm">
        <span className="font-semibold">@{display.author.username ?? "kullanıcı"}</span>
        <span className="text-xs text-muted">{isClient ? relativeTimeTr(display.createdAt) : ""}</span>
        {display.editedAt ? <span className="text-xs text-muted">· düzenlendi</span> : null}
      </div>

      <p className="mt-1 whitespace-pre-line break-words text-[0.95rem] leading-relaxed">{display.body}</p>
    </>
  );

  const body = (
    <article className="rounded-card border border-line bg-surface p-4">
      {editing ? (
        editor
      ) : linkToThread ? (
        <Link href={`/topluluk/gonderi/${display.id}`} className="block">
          {header}
        </Link>
      ) : (
        header
      )}

      <div className="mt-3 -ml-2 flex items-center gap-1 text-muted">
        <span className="flex items-center">
          <span className="grid size-9 place-items-center rounded-full">
            <MessageCircle className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums">{display.replyCount}</span>
        </span>

        <button type="button" onClick={() => void repost()} aria-pressed={state.reposted} className={cn("flex items-center", state.reposted && "text-success")}>
          <span className="grid size-9 place-items-center rounded-full">
            <Repeat2 className="size-[18px]" aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums">{state.repostCount}</span>
        </button>

        <button type="button" onClick={() => void like()} aria-pressed={state.liked} className={cn("flex items-center", state.liked && "text-sakura")}>
          <span className="grid size-9 place-items-center rounded-full">
            <Heart className={cn("size-[18px]", state.liked && "fill-current")} aria-hidden="true" />
          </span>
          <span className="text-xs tabular-nums">{state.likeCount}</span>
        </button>

        <button type="button" onClick={() => void bookmark()} aria-pressed={state.bookmarked} className={cn("ml-auto flex items-center", state.bookmarked && "text-accent")}>
          <span className="grid size-9 place-items-center rounded-full">
            <Bookmark className={cn("size-[18px]", state.bookmarked && "fill-current")} aria-hidden="true" />
          </span>
        </button>

        {!mine ? <ReportButton targetType="post" targetId={display.id} /> : null}

        {mine && !state.repostOf && !editing ? (
          <button
            type="button"
            onClick={() => {
              setDraft(state.body);
              setEditing(true);
            }}
            className="grid size-9 place-items-center rounded-full"
            aria-label="Gönderiyi düzenle"
          >
            <Pencil className="size-[18px]" aria-hidden="true" />
          </button>
        ) : null}

        {mine && !state.repostOf ? (
          confirmingDelete ? (
            <button type="button" onClick={() => void remove()} className="grid size-9 place-items-center rounded-full text-danger" aria-label="Silmeyi onayla">
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </button>
          ) : (
            <button type="button" onClick={() => setConfirmingDelete(true)} className="grid size-9 place-items-center rounded-full" aria-label="Gönderiyi sil">
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </button>
          )
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </article>
  );

  return body;
}
