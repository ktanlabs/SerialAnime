"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { EmbeddedPost, PostDto, TimelinePage, TimelineSort } from "@/lib/community/posts";
import { PostCard } from "@/components/community/PostCard";
import { PostComposer } from "@/components/community/PostComposer";
import { QuoteDialog } from "@/components/community/QuoteDialog";
import { cn } from "@/lib/core/cn";
import { buttonVariants } from "@/components/ui/button";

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
  /** Etiket akışı: sekmeler ve "daha fazla" bu etikete göre istek atar. */
  hashtag?: string;
  /**
   * Sayfa canlı akışa bağlı mı? Kaydedilenler gibi kendi listesini sunucudan alan yüzeylerde
   * `false` verilir: sekmeler ve yenile düğmesi genel akışı yükleyip listeyi bozamaz.
   */
  live?: boolean;
}

type LoadState = "idle" | "loading" | "error";

const SORT_TABS: { id: TimelineSort; label: string; hint: string }[] = [
  { id: "for-you", label: "Sana göre", hint: "Takip ettiklerin ve ilgi görenler" },
  { id: "latest", label: "Son", hint: "En yeni gönderiler" },
  { id: "trending", label: "Trend", hint: "Son iki haftanın en çok konuşulanları" },
];

/** `latest` akışında imleç ISO tarih, sıralı akışlarda offset olarak gönderilir. */
function feedUrl(sort: TimelineSort, cursor?: string | null, hashtag?: string): string {
  const params = new URLSearchParams();
  if (sort !== "latest") params.set("sort", sort);
  if (cursor) params.set("before", cursor);
  if (hashtag) params.set("hashtag", hashtag);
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
  hashtag,
  live = true,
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
      const response = await fetch(feedUrl(sort, cursor, hashtag), { cache: "no-store" });
      if (!response.ok) throw new Error();
      const page = (await response.json()) as TimelinePage;
      setPosts((current) => [...current, ...page.posts.filter((post) => !current.some((p) => p.id === post.id))]);
      setCursor(page.nextCursor);
      setState("idle");
    } catch {
      setState("error");
    }
  }, [cursor, sort, state, hashtag]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const response = await fetch(feedUrl(sort, null, hashtag), { cache: "no-store" });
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
  }, [sort, hashtag]);

  const changeSort = useCallback(
    async (next: TimelineSort) => {
      if (next === sort || state === "loading") return;
      setSort(next);
      setState("loading");
      try {
        const response = await fetch(feedUrl(next, null, hashtag), { cache: "no-store" });
        if (!response.ok) throw new Error();
        const page = (await response.json()) as TimelinePage;
        setPosts(page.posts);
        setCursor(page.nextCursor);
        setState("idle");
      } catch {
        setState("error");
      }
    },
    [sort, state, hashtag],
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
      className="press grid size-9 place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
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
            {eyebrow ? <p className="kicker">{eyebrow}</p> : null}
            {title ? <h2 className="display-title mt-1 text-[1.375rem] sm:text-[2rem]">{title}</h2> : null}
            {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {action}
            {live ? refreshButton : null}
          </div>
        </header>
      ) : null}

      {/* Akış üç ayrı yüzeyden oluşur: sıralama şeridi, yazma alanı ve gönderi listesi.
          Böylece kart içinde kart görünmez. */}
      <div className="flex min-w-0 flex-col gap-3">
      {live ? (
      <div
        role="group"
        aria-label="Akış sıralaması"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-control border border-border bg-card px-1.5 py-1.5 shadow-surface"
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
              className="chip"
            >
              {tab.label}
            </button>
          );
        })}
        {state === "loading" ? <span className="ml-1 text-xs text-muted-foreground">Yükleniyor…</span> : null}
        {header ? null : <span className="ml-auto">{refreshButton}</span>}
      </div>
      ) : null}

      {viewer ? (
        <PostComposer viewer={viewer} onPosted={prepend} />
      ) : (
        // Misafir çağrısı: dolgulu mavi blok yerine ince kurallı tek şerit; metin
        // kendi zemininde kalır, kontrast düşmez.
        <div className="flex flex-col gap-3 border-b border-border/70 px-3 py-3.5 sm:flex-row sm:items-center sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Topluluğa katıl</p>
            <p className="text-sm text-muted-foreground">
              Gönderi paylaşmak, yanıtlamak ve alıntılamak için giriş yap.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/giris" className={buttonVariants({ size: "default" })}>
              Giriş yap
            </Link>
            <Link href="/kayit" className={buttonVariants({ variant: "secondary", size: "default" })}>
              Kayıt ol
            </Link>
          </div>
        </div>
      )}

      {posts.length === 0 ? (
        <p className="rounded-surface border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground shadow-surface">
          {emptyText ?? "Akış şu an sessiz. İlk gönderiyi sen paylaş."}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-surface border border-border bg-card shadow-surface [&>li:last-child>article]:border-b-0">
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
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={state === "loading"}
          className="w-full rounded-surface border border-border bg-card px-4 py-3 text-sm font-semibold text-primary shadow-surface transition-colors hover:bg-secondary/60 disabled:opacity-50"
        >
          {state === "loading" ? "Yükleniyor…" : "Daha fazla göster"}
        </button>
      ) : null}

      {state === "error" && !cursor ? (
        <p role="alert" className="border-t border-border/70 px-4 py-3 text-xs text-destructive">
          Akış yüklenemedi. Yenilemeyi dene.
        </p>
      ) : null}
      </div>

      <QuoteDialog open={quoteOf !== null} onOpenChange={(open) => (open ? undefined : setQuoteOf(null))} quoteOf={quoteOf} viewer={viewer} onQuoted={prepend} />
    </section>
  );
}
