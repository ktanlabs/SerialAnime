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
            {live ? refreshButton : null}
          </div>
        </header>
      ) : null}

      {/* Akış tek yüzey: sekmeler, yazma satırı ve gönderiler aynı panelde;
          aralarında kutu değil ince çizgi var (X düzeni). Sekmeler alt çizgiyle işaretlenir. */}
      <div className="min-w-0 overflow-hidden rounded-xl bg-card">
      {live ? (
      <div
        role="group"
        aria-label="Akış sıralaması"
        className="flex flex-wrap items-center gap-1 border-b border-border/70 px-3 sm:px-4"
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
        <p className="px-4 py-12 text-center text-sm text-muted-foreground">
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
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={state === "loading"}
          className="w-full border-t border-border/70 px-4 py-3.5 text-sm font-semibold text-primary transition-colors hover:bg-muted/40 disabled:opacity-50"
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
