"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Newspaper, Search, UserRound, X } from "lucide-react";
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

const shortDate = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Istanbul",
});

/**
 * Blog akışı — dergi düzeni.
 *
 * Öne çıkan yazı geniş bir kapak bandında durur; kalan yazılar iki sütunlu
 * kart ızgarasına dağılır. Arama başlık, özet ve yazarda çalışır; yıl şeridi
 * yayın tarihinden türetilir.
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-surface border bg-card p-3 shadow-surface sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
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
            className="field h-10 w-full pl-9 pr-9 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring sm:text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Aramayı temizle"
              className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {years.length > 1 ? (
          <div role="tablist" aria-label="Yayın yılı" className="no-scrollbar flex gap-1.5 overflow-x-auto">
            <button
              type="button"
              role="tab"
              aria-selected={year === "all"}
              onClick={() => setYear("all")}
              className="chip h-9 flex-none"
            >
              Tüm yıllar
            </button>
            {years.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={year === item}
                onClick={() => setYear(item)}
                className="chip h-9 flex-none tabular-nums"
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {isFiltered ? (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums">{filtered.length} yazı</span>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setYear("all");
            }}
            className="rounded font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Süzgeçleri temizle
          </button>
        </div>
      ) : null}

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
              className="press inline-flex h-9 items-center rounded-control border bg-secondary px-3.5 text-sm font-semibold transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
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
              className="group relative isolate flex min-w-0 flex-col overflow-hidden rounded-surface border bg-card shadow-surface transition-colors hover:bg-secondary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_20%,var(--card)),transparent_66%)]"
              />
              <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />
              <span className="relative flex flex-col gap-3 p-5 sm:p-7">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex h-6 items-center rounded-item bg-primary/12 px-2 text-[0.66rem] font-bold uppercase tracking-[0.12em] text-primary">
                    {isFiltered ? "İlk sonuç" : "Öne çıkan"}
                  </span>
                  <span className="inline-flex h-6 items-center gap-1 rounded-item bg-background/60 px-2 text-[0.7rem] font-medium text-muted-foreground">
                    <CalendarDays className="size-3" aria-hidden="true" />
                    {dateFormat.format(new Date(featured.publishedAt))}
                  </span>
                </span>

                <h2 className="max-w-[26ch] font-secondary text-[1.5rem] font-bold leading-[1.12] tracking-[-0.035em] text-balance group-hover:text-primary sm:text-[2rem]">
                  {featured.title}
                </h2>
                <p className="line-clamp-3 max-w-[58ch] text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">
                  {featured.excerpt}
                </p>

                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  {featured.authorName ? (
                    <span className="inline-flex items-center gap-1">
                      <UserRound className="size-3.5" aria-hidden="true" />@{featured.authorName}
                    </span>
                  ) : null}
                  <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    Yazıyı oku
                    <ArrowUpRight
                      className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </span>
              </span>
            </Link>
          ) : null}

          {rest.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((post) => (
                <li key={post.slug} className="min-w-0">
                  <Link
                    href={`/blog/${post.slug}`}
                    className={cn(
                      "group flex h-full flex-col gap-2 rounded-surface border bg-card p-4 shadow-surface transition-colors",
                      "hover:border-primary/35 hover:bg-secondary/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-[0.7rem] font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="size-3" aria-hidden="true" />
                        {shortDate.format(new Date(post.publishedAt))}
                      </span>
                      <ArrowUpRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="min-w-0 text-[0.98rem] font-semibold leading-snug tracking-[-0.02em] group-hover:text-primary">
                      {post.title}
                    </span>
                    <span className="line-clamp-3 text-[0.82rem] leading-relaxed text-muted-foreground">
                      {post.excerpt}
                    </span>
                    {post.authorName ? (
                      <span className="mt-auto pt-1 text-[0.7rem] text-muted-foreground">@{post.authorName}</span>
                    ) : null}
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
