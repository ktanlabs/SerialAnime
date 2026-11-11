"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import type { EmbeddedPost, PostDto, TimelinePage } from "@/lib/community/posts";
import { PostCard } from "@/components/community/PostCard";
import { PostComposer } from "@/components/community/PostComposer";
import { QuoteDialog } from "@/components/community/QuoteDialog";
import { cn } from "@/lib/core/cn";

export interface TimelineViewer {
  id: string;
  name: string;
  image: string | null;
  username: string | null;
}

interface TimelineProps {
  initial: TimelinePage;
  viewer: TimelineViewer | null;
  title: string;
  /** Başlığın altında görünen küçük açıklama. */
  subtitle?: string;
  /** Akış boşken gösterilecek metin. */
  emptyText?: string;
  /** Başlıkta gösterilecek ek düğme (ör. geri bağlantısı). */
  leading?: React.ReactNode;
  /** Başlığın sağındaki ek eylemler (ör. "Kaydedilenler" bağlantısı). */
  action?: React.ReactNode;
  /** Başlığın üstündeki küçük yön etiketi. */
  eyebrow?: string;
}

type LoadState = "idle" | "loading" | "error";

/** Topluluk zaman tüneli: tek akış, gönderi yazma, alıntı ve "daha fazla yükle". */
export function Timeline({ initial, viewer, title, subtitle, emptyText, leading, action, eyebrow }: TimelineProps) {
  const [posts, setPosts] = useState(initial.posts);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [state, setState] = useState<LoadState>("idle");
  const [refreshing, setRefreshing] = useState(false);
  const [quoteOf, setQuoteOf] = useState<EmbeddedPost | null>(null);

  const loadMore = useCallback(async () => {
    if (!cursor || state === "loading") return;
    setState("loading");
    try {
      const response = await fetch(`/api/posts?before=${encodeURIComponent(cursor)}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const page = (await response.json()) as TimelinePage;
      setPosts((current) => [...current, ...page.posts.filter((post) => !current.some((p) => p.id === post.id))]);
      setCursor(page.nextCursor);
      setState("idle");
    } catch {
      setState("error");
    }
  }, [cursor, state]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch("/api/posts", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const page = (await response.json()) as TimelinePage;
      setPosts(page.posts);
      setCursor(page.nextCursor);
      setState("idle");
    } catch {
      setState("error");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const removePost = useCallback((id: string) => {
    setPosts((current) => current.filter((post) => post.id !== id));
  }, []);

  const prepend = useCallback((post: PostDto) => {
    setPosts((current) => [post, ...current]);
  }, []);

  return (
    <section className="min-w-0 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
        {leading}
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="eyebrow flex items-center gap-2">
              <span className="h-px w-5 shrink-0 bg-accent" aria-hidden="true" />
              {eyebrow}
            </p>
          ) : null}
          <h1 className="font-display text-xl font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {action}
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing}
            className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-50"
            aria-label="Akışı yenile"
          >
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden="true" />
          </button>
        </div>
      </header>

      {viewer ? (
        <PostComposer viewer={viewer} onPosted={prepend} />
      ) : (
        <div className="flex flex-col gap-3 border-b border-line bg-accent-soft/40 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Topluluğa katıl</p>
            <p className="text-sm text-muted">Gönderi paylaşmak, yanıtlamak ve alıntılamak için giriş yap.</p>
          </div>
          <div className="flex gap-2">
            <Link href="/giris" className="h-9 rounded-full bg-accent px-4 text-sm font-bold leading-9 text-accent-fg">
              Giriş yap
            </Link>
            <Link href="/kayit" className="h-9 rounded-full border border-line px-4 text-sm font-semibold leading-9 hover:bg-surface-2">
              Kayıt ol
            </Link>
          </div>
        </div>
      )}

      {posts.length === 0 ? (
        <p className="border-b border-line px-4 py-10 text-center text-sm text-muted sm:px-5">
          {emptyText ?? "Akış şu an sessiz. İlk gönderiyi sen paylaş."}
        </p>
      ) : (
        <ul className="[&>li:last-child>article]:border-b-0">
          {posts.map((post) => (
            <li key={post.id}>
              <PostCard
                post={post}
                mine={post.author.id === viewer?.id}
                onDeleted={removePost}
                onQuoted={setQuoteOf}
              />
            </li>
          ))}
        </ul>
      )}

      {cursor ? (
        <div className="flex flex-col items-center gap-2 px-4 py-5">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={state === "loading"}
            className="h-10 rounded-full border border-line px-5 text-sm font-semibold transition-colors hover:bg-surface-2 disabled:opacity-50"
          >
            {state === "loading" ? "Yükleniyor…" : "Daha fazla göster"}
          </button>
          {state === "error" ? (
            <p role="alert" className="text-xs text-danger">
              Daha fazla gönderi yüklenemedi. Tekrar dene.
            </p>
          ) : null}
        </div>
      ) : null}

      <QuoteDialog open={quoteOf !== null} onOpenChange={(open) => (open ? undefined : setQuoteOf(null))} quoteOf={quoteOf} viewer={viewer} onQuoted={prepend} />
    </section>
  );
}
