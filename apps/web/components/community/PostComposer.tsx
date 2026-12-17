"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Lock } from "lucide-react";
import { useInteractionLock } from "@/components/system/AccountStatusProvider";
import { POST_MAX_LENGTH, relativeTimeTr } from "@serialanime/shared";
import { Avatar } from "@/components/ui/kit";
import { PostText } from "@/components/community/PostText";
import type { EmbeddedPost, PostDto } from "@/lib/community/posts";
import { cn } from "@/lib/core/cn";
import { requestQuestCheck } from "@/lib/core/quest-events";

interface PostComposerProps {
  viewer: { name: string; image: string | null; username: string | null } | null;
  placeholder?: string;
  parentId?: string | null;
  /** Dolu ise gönderi bir alıntıdır; alıntılanan gönderi önizlemede görünür. */
  quoteOf?: EmbeddedPost | null;
  onPosted: (post: PostDto) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

const ERRORS: Record<string, string> = {
  unauthorized: "Gönderi paylaşmak için giriş yapmalısın.",
  muted: "Şu an susturulmuş durumdasın, yeni içerik paylaşamazsın.",
  rate_limited: "Çok hızlı paylaşıyorsun. Biraz bekleyip tekrar dene.",
  post_empty: "Gönderi boş olamaz.",
  feature_disabled: "Gönderi paylaşma şu an geçici olarak kapalı. Daha sonra tekrar dene.",
  post_too_long: `Gönderi en fazla ${POST_MAX_LENGTH} karakter olabilir.`,
  parent_not_found: "Yanıt verdiğin gönderi artık yok.",
  blocked: "Bu kullanıcıyla etkileşim kuramazsın.",
};
const GENERIC_ERROR = "Bir şeyler ters gitti. Lütfen tekrar dene.";

const RING_RADIUS = 9;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function PostComposer({
  viewer,
  placeholder = "Neler oluyor?",
  parentId = null,
  quoteOf = null,
  onPosted,
  onCancel,
  autoFocus,
}: PostComposerProps) {
  // Anime/liste sayfalarındaki "Topluluk" düğmesi metni `?paylas=…` ile taşır.
  const [text, setText] = useState(() => {
    if (typeof window === "undefined") return "";
    const preset = new URLSearchParams(window.location.search).get("paylas");
    return preset ? preset.slice(0, POST_MAX_LENGTH) : "";
  });
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lock = useInteractionLock();

  const length = Array.from(text).length;
  const remaining = POST_MAX_LENGTH - length;
  const tooLong = remaining < 0;
  const canSubmit = text.trim().length > 0 && !tooLong && !posting;
  const progress = Math.min(length / POST_MAX_LENGTH, 1);

  function grow(element: HTMLTextAreaElement) {
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!canSubmit) return;

    setPosting(true);
    setError(null);
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text, parentId, quoteOfId: quoteOf?.id ?? null }),
      });
      const data = (await response.json().catch(() => ({}))) as { post?: PostDto; error?: string };
      if (!response.ok || !data.post) {
        setError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
      requestQuestCheck();
      onPosted(data.post);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setPosting(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void submit();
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
          <p className="font-semibold text-foreground">Paylaşım kilitli</p>
          <p className="mt-0.5 text-xs leading-relaxed">{lock.reason} Kısıt kalkınca tekrar paylaşabilirsin.</p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="flex gap-2.5 rounded-surface border border-border bg-card p-3.5 shadow-surface"
    >
      <Avatar name={viewer?.name || viewer?.username || "?"} src={viewer?.image} size="md" className="mt-0.5" />

      <div className="min-w-0 flex-1">
        <label className="sr-only" htmlFor={`post-composer-${parentId ?? quoteOf?.id ?? "root"}`}>
          {parentId ? "Yanıt" : "Gönderi"}
        </label>
        <textarea
          id={`post-composer-${parentId ?? quoteOf?.id ?? "root"}`}
          ref={textareaRef}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            grow(event.target);
          }}
          onKeyDown={onKeyDown}
          rows={2}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="w-full resize-none overflow-hidden bg-transparent py-2 text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground sm:text-[0.9375rem]"
        />

        {quoteOf ? (
          <div className="mb-2 rounded-control bg-muted/40 p-3">
            <span className="flex flex-wrap items-center gap-x-1.5 text-[0.8125rem]">
              <Avatar name={quoteOf.author.name || quoteOf.author.username || "?"} src={quoteOf.author.image} size="sm" className="size-6" />
              <span className="font-semibold">{quoteOf.author.name}</span>
              <span className="text-muted-foreground">@{quoteOf.author.username ?? "kullanici"}</span>
              <span className="text-muted-foreground">·</span>
              <span className="text-muted-foreground">{relativeTimeTr(quoteOf.createdAt)}</span>
            </span>
            <PostText body={quoteOf.body} className="mt-1 line-clamp-4 whitespace-pre-wrap break-words text-sm leading-relaxed" />
          </div>
        ) : null}

        <div className="mt-2 flex items-center justify-end gap-2">
          <span className="hidden text-xs text-muted-foreground sm:inline">Ctrl + Enter ile gönder</span>

          <span className={cn("flex items-center gap-1.5 transition-opacity", length === 0 && "pointer-events-none opacity-0")}>
            {remaining <= 20 ? (
              <span className={cn("text-xs font-semibold tabular-nums", tooLong ? "text-destructive" : "text-muted-foreground")}>{remaining}</span>
            ) : null}
            <svg viewBox="0 0 24 24" className="size-6 -rotate-90" aria-hidden="true">
              <circle cx="12" cy="12" r={RING_RADIUS} fill="none" stroke="var(--line)" strokeWidth="2.5" />
              <circle
                cx="12"
                cy="12"
                r={RING_RADIUS}
                fill="none"
                stroke={tooLong ? "var(--danger)" : "var(--accent)"}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
                className="transition-[stroke-dashoffset] duration-150"
              />
            </svg>
          </span>

          {onCancel ? (
            <button type="button" onClick={onCancel} className="h-9 rounded-control px-4 text-sm font-semibold text-muted-foreground hover:bg-muted">
              Vazgeç
            </button>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit}
            className="h-9 rounded-control bg-primary px-4 text-[0.8125rem] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {posting ? "Gönderiliyor…" : parentId ? "Yanıtla" : quoteOf ? "Alıntıla" : "Gönder"}
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
