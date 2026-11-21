"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { EmbeddedPost, PostDto, TimelinePage, TimelineSort } from "@/lib/community/posts";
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
  /** Sayfanın kendi başlığı varsa kapatılır (tek başlık kuralı). */
  header?: boolean;
  title?: string;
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
  /** Açılışta seçili sekme; sunucudan gelen ilk sayfa bu sıralamayla üretilir. */
  initialSort?: TimelineSort;
}

type LoadState = "idle" | "loading" | "error";

const SORT_TABS: { id: TimelineSort; label: string; hint: string }[] = [
  { id: "for-you", label: "Sana göre", hint: "Takip ettiklerin ve ilgi görenler" },
  { id: "latest", label: "Son", hint: "En yeni gönderiler" },
  { id: "trending", label: "Trend", hint: "Son iki haftanın en çok konuşulanları" },
];

/** `latest` akışında imleç ISO tarih, sıralı akışlarda offset olarak gönderilir. */
function feedUrl(sort: TimelineSort, cursor?: string | null): string {
  const params = new URLSearchParams();
  if (sort !== "latest") params.set("sort", sort);
  if (cursor) params.set("before", cursor);
  const query = params.toString();
  return query ? `/api/posts?${query}` : "/api/posts";
}

/** Topluluk zaman tüneli: sıralama sekmeleri, gönderi yazma, alıntı ve "daha fazla yükle". */
export function Timeline({
  initial,
  viewer,
  header = true,
  title,
  subtitle,
  emptyText,
  leading,
  action,
  eyebrow,
  initialSort = "latest",
}: TimelineProps) {
  const [sort, setSort] = useState<TimelineSort>(initialSort);
  const [posts, setPosts] = useState(initial.posts);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [state, setState] = useState<LoadState>("idle");
  const [refreshing, setRefreshing] = useState(false);
  const [quoteOf, setQuoteOf] = useState<EmbeddedPost | null>(null);

  const loadMore = useCallback(async () => {
    if (!cursor || state === "loading") return;
    setState("loading");
    try {
      const response = await fetch(feedUrl(sort, cursor), { cache: "no-store" });
      if (!response.ok) throw new Error();
      const page = (await response.json()) as TimelinePage;
      setPosts((current) => [...current, ...page.posts.filter((post) => !current.some((p) => p.id === post.id))]);
      setCursor(page.nextCursor);
      setState("idle");
    } catch {
      setState("error");
    }
  }, [cursor, sort, state]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch(feedUrl(sort), { cache: "no-store" });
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
  }, [sort]);

  const changeSort = useCallback(
    async (next: TimelineSort) => {
      if (next === sort || state === "loading") return;
      setSort(next);
      setState("loading");
      try {
        const response = await fetch(feedUrl(next), { cache: "no-store" });
        if (!response.ok) throw new Error();
        const page = (await response.json()) as TimelinePage;
        setPosts(page.posts);
        setCursor(page.nextCursor);
        setState("idle");
      } catch {
        setState("error");
      }
    },
    [sort, state],
  );

  const removePost = useCallback((id: string) => {
    setPosts((current) => current.filter((post) => post.id !== id));
  }, []);

  const prepend = useCallback((post: PostDto) => {
    setPosts((current) => [post, ...current]);
  }, []);

  const refreshButton = (
    <button
      type="button"
      onClick={() => void refresh()}
      disabled={refreshing}
      className="press grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
      aria-label="Akışı yenile"
    >
      <RefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden="true" />
    </button>
  );

  return (
    <section className="flex min-w-0 flex-col gap-3">
      {header ? (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {leading}
          <div className="min-w-0 flex-1">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            {title ? <h2 className="text-[1.05rem] font-semibold tracking-[-0.02em]">{title}</h2> : null}
            {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {action}
            {refreshButton}
          </div>
        </header>
      ) : null}

      {/* Sıralama sekmeleri alt çizgiyle işaretlenir: kapsül dolgusu sayfadaki
          tek "seçim" rengini sıradan düğmelere dağıtıyordu. */}
      <div
        role="group"
        aria-label="Akış sıralaması"
        className="flex flex-wrap items-center gap-1 border-b border-border"
      >
        {SORT_TABS.map((tab) => {
          const active = tab.id === sort;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => void changeSort(tab.id)}
              aria-pressed={active}
              title={tab.hint}
              className={cn(
                "press relative flex h-10 items-center px-3 text-sm first:pl-0",
                active
                  ? "font-semibold text-foreground"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {active ? (
                <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
        {state === "loading" ? <span className="ml-1 text-xs text-muted-foreground">Yükleniyor…</span> : null}
        {header ? null : <span className="ml-auto">{refreshButton}</span>}
      </div>

      {viewer ? (
        <div className="rounded-xl bg-card p-3 ring-1 ring-foreground/10 sm:p-4">
          <PostComposer viewer={viewer} onPosted={prepend} />
        </div>
      ) : (
        // Misafir çağrısı: dolgulu mavi blok yerine ince kurallı tek şerit; metin
        // kendi zemininde kalır, kontrast düşmez.
        <div className="flex flex-col gap-3 border-y border-border py-3.5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Topluluğa katıl</p>
            <p className="text-sm text-muted-foreground">
              Gönderi paylaşmak, yanıtlamak ve alıntılamak için giriş yap.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/giris"
              className="press inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Giriş yap
            </Link>
            <Link
              href="/kayit"
              className="press inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm font-semibold hover:bg-muted"
            >
              Kayıt ol
            </Link>
          </div>
        </div>
      )}

      {posts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          {emptyText ?? "Akış şu an sessiz. İlk gönderiyi sen paylaş."}
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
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
        <div className="flex flex-col items-center gap-2 py-5">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={state === "loading"}
            className="h-11 rounded-lg border border-border bg-card px-5 text-sm font-semibold transition-colors hover:bg-muted disabled:opacity-50"
          >
            {state === "loading" ? "Yükleniyor…" : "Daha fazla göster"}
          </button>
          {state === "error" ? (
            <p role="alert" className="text-xs text-destructive">
              Daha fazla gönderi yüklenemedi. Tekrar dene.
            </p>
          ) : null}
        </div>
      ) : null}

      <QuoteDialog open={quoteOf !== null} onOpenChange={(open) => (open ? undefined : setQuoteOf(null))} quoteOf={quoteOf} viewer={viewer} onQuoted={prepend} />
    </section>
  );
}
