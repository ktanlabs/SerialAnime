"use client";

import { useState, type FormEvent } from "react";
import { POST_MAX_LENGTH } from "@serialanime/shared";
import type { PostDto } from "@/lib/community/posts";
import { cn } from "@/lib/core/cn";

interface PostComposerProps {
  placeholder?: string;
  parentId?: string | null;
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

export function PostComposer({ placeholder = "Ne düşünüyorsun?", parentId = null, onPosted, onCancel, autoFocus }: PostComposerProps) {
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const length = Array.from(text).length;
  const tooLong = length > POST_MAX_LENGTH;
  const canSubmit = text.trim().length > 0 && !tooLong && !posting;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;

    setPosting(true);
    setError(null);
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text, parentId }),
      });
      const data = (await response.json().catch(() => ({}))) as { post?: PostDto; error?: string };
      if (!response.ok || !data.post) {
        setError((data.error && ERRORS[data.error]) || GENERIC_ERROR);
        return;
      }
      setText("");
      onPosted(data.post);
    } catch {
      setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
    } finally {
      setPosting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
      <label className="sr-only" htmlFor={`post-composer-${parentId ?? "root"}`}>
        Gönderi
      </label>
      <textarea
        id={`post-composer-${parentId ?? "root"}`}
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={parentId ? 2 : 3}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full resize-y rounded-xl border border-line bg-bg p-3 text-fg outline-none placeholder:text-muted focus:border-accent"
      />
      <div className="flex items-center justify-between">
        <span className={cn("text-xs tabular-nums", tooLong ? "text-danger" : "text-muted")}>
          {length} / {POST_MAX_LENGTH}
        </span>
        <div className="flex gap-2">
          {onCancel ? (
            <button type="button" onClick={onCancel} className="h-10 rounded-full bg-surface-2 px-4 text-sm font-semibold">
              Vazgeç
            </button>
          ) : null}
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg disabled:opacity-50"
          >
            {posting ? "Paylaşılıyor…" : parentId ? "Yanıtla" : "Paylaş"}
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
