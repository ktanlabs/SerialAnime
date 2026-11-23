"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Newspaper, Search, X } from "lucide-react";
import { EmptyState } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";

/** Sunucu modeliyle aynı alanlar; `server-only` modülünden tip çekmemek için yerel tanım. */
interface BlogListItem {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  authorName: string | null;
}

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Istanbul",
});

const CHIP_BASE =
  "press flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const CHIP_SELECTED = "bg-primary/10 text-primary ring-primary/25";
const CHIP_IDLE = "bg-card text-muted-foreground ring-foreground/8 hover:bg-muted/60 hover:text-foreground";

/**
 * Blog akışı: öne çıkan yazı + liste. Arama başlık, özet ve yazarda çalışır;
 * yıl şeridi yayın tarihinden türetilir. Süzgeç yokken öne çıkan yazı korunur.
 */
export function BlogFeed({ posts }: { posts: BlogListItem[] }) {
  const [query, setQuery] = useState("");
  const [year, setYear] = useState<"all" | number>("all");

  const years = useMemo(() => {
    const set = new Set(posts.map((post) => new Date(post.publishedAt).getUTCFullYear()));
    return [...set].sort((a, b) => b - a);
  }, [posts]);

  const needle = query.trim().toLocaleLowerCase("tr");
  const filtered = useMemo(() => {
    return posts.filter((post) => {
      const matchesYear = year === "all" || new Date(post.publishedAt).getUTCFullYear() === year;
      const haystack = `${post.title} ${post.excerpt} ${post.authorName ?? ""}`.toLocaleLowerCase("tr");
      return matchesYear && (!needle || haystack.includes(needle));
    });
  }, [posts, year, needle]);

  const isFiltered = needle.length > 0 || year !== "all";
  const [featured, ...rest] = filtered;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2.5">
        <div className="relative">
          <label htmlFor="blog-ara" className="sr-only">
            Yazı ara
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="blog-ara"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Yazı ara: duyuru, rehber, sezon…"
            autoComplete="off"
            className="h-10 w-full rounded-lg bg-card pl-9 pr-9 text-base ring-1 ring-foreground/10 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Aramayı temizle"
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {years.length > 1 ? (
          <div role="tablist" aria-label="Yayın yılı" className="rail gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={year === "all"}
              onClick={() => setYear("all")}
              className={cn(CHIP_BASE, year === "all" ? CHIP_SELECTED : CHIP_IDLE)}
            >
              Tüm yıllar
              <span className="tabular-nums opacity-70">{posts.length}</span>
            </button>
            {years.map((item) => {
              const count = posts.filter(
                (post) => new Date(post.publishedAt).getUTCFullYear() === item,
              ).length;
              return (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={year === item}
                  onClick={() => setYear(item)}
                  className={cn(CHIP_BASE, year === item ? CHIP_SELECTED : CHIP_IDLE)}
                >
                  {item}
                  <span className="tabular-nums opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {isFiltered ? (
          <p className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">{filtered.length} yazı bulundu</span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setYear("all");
              }}
              className="font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Süzgeçleri temizle
            </button>
          </p>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title="Eşleşen yazı yok"
          description="Başka bir sözcük dene ya da yıl süzgecini kaldır."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setYear("all");
              }}
              className="press inline-flex h-9 items-center rounded-lg bg-muted/50 px-3.5 text-sm font-semibold ring-1 ring-foreground/10 transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              Tüm yazılar
            </button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {featured ? (
            <Link
              href={`/blog/${featured.slug}`}
              className="group flex flex-col gap-2.5 rounded-xl bg-muted/25 p-5 ring-1 ring-foreground/8 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
            >
              <p className="eyebrow">{isFiltered ? "İlk sonuç" : "Öne çıkan yazı"}</p>
              <h2 className="max-w-2xl text-2xl font-semibold leading-tight tracking-[-0.03em] text-balance group-hover:text-primary sm:text-3xl">
                {featured.title}
              </h2>
              <p className="line-clamp-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {featured.excerpt}
              </p>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                {dateFormat.format(new Date(featured.publishedAt))}
                {featured.authorName ? <span aria-hidden="true">·</span> : null}
                {featured.authorName ? <span>@{featured.authorName}</span> : null}
                <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  Yazıyı oku
                  <ArrowUpRight
                    className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </span>
            </Link>
          ) : null}

          {rest.length > 0 ? (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/20 ring-1 ring-foreground/8">
              {rest.map((post) => (
                <li key={post.slug}>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="group flex flex-col gap-1 p-4 transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-5"
                  >
                    <span className="text-xs text-muted-foreground">
                      {dateFormat.format(new Date(post.publishedAt))}
                      {post.authorName ? ` · @${post.authorName}` : ""}
                    </span>
                    <span className="text-base font-semibold leading-snug tracking-[-0.02em] group-hover:text-primary">
                      {post.title}
                    </span>
                    <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {post.excerpt}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}
