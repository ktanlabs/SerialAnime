import type { Metadata } from "next";
import Link from "next/link";
import { ListVideo, Search, SearchX, TrendingUp, UserRound } from "lucide-react";
import { GENRE_LABELS } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { getViewer } from "@/lib/auth/viewer";
import { browseAnime, listTrending } from "@/lib/catalog/catalog";
import { searchLists, searchUsers } from "@/lib/search/search";
import { LIST_TIMEOUT_MS } from "@/lib/core/safe-data";
import { withTimeout } from "@/lib/core/with-timeout";
import { parseBrowseFilters } from "@serialanime/shared";

export const metadata: Metadata = { title: "Ara", robots: { index: false, follow: true } };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

const POPULAR_GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Romance",
  "Sci-Fi",
  "Mystery",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

/**
 * Arama sayfası — yeni ana sayfa diliyle aynı: tek yüzey başlık, geniş arama
 * alanı, tür kapıları ve afiş ızgarası. Sonuçlar sunucuda süzülür.
 */
export default async function SearchPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = (q ?? "").trim().slice(0, 80);
  const viewer = await getViewer();

  const results = query
    ? await withTimeout(
        browseAnime(viewer, { ...parseBrowseFilters({ q: query }, new Date().getFullYear()), page: 1 }, 30),
        LIST_TIMEOUT_MS,
      ).catch(() => null)
    : null;

  const [people, lists] = query
    ? await Promise.all([
        searchUsers(query, 12).catch(() => []),
        searchLists(query, 8).catch(() => []),
      ])
    : [[], []];

  const trending = query ? [] : ((await withTimeout(listTrending(viewer, 12), LIST_TIMEOUT_MS).catch(() => [])) ?? []);

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <section className="flex flex-col">
        <PageHeader
          eyebrow="Ara"
          title={query ? `“${query}”` : "Ne izlemek istiyorsun?"}
          description={
            query
              ? "Başlıkta eşleşen animeler. Sonucu daraltmak için tür kapılarını kullan."
              : "Anime adı yaz ya da türlerden birini seç."
          }
        />

        <form method="get" action="/ara" role="search" className="relative mt-4 max-w-2xl">
          <label htmlFor="ara-q" className="sr-only">
            Anime ara
          </label>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            id="ara-q"
            type="search"
            name="q"
            defaultValue={query}
            autoFocus={!query}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Anime adı yaz"
            className="h-11 w-full rounded-control border border-border bg-secondary/60 pl-11 pr-24 text-base text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring"
          />
          <button
            type="submit"
            className="press absolute right-1.5 top-1/2 h-9 -translate-y-1/2 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            Ara
          </button>
        </form>

        <nav aria-label="Türler" className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
          {POPULAR_GENRES.map((genre) => (
            <Link key={genre} href={`/anime?tur=${encodeURIComponent(genre)}`} className="chip">
              {GENRE_LABELS[genre] ?? genre}
            </Link>
          ))}
        </nav>
      </section>

      {query ? (
        results === null ? (
          <EmptyState
            icon={SearchX}
            title="Arama yapılamadı"
            description="Bağlantı sorunu olabilir. Sayfayı yenileyince yeniden denenecek."
            className="bg-card"
          />
        ) : results.items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Sonuç yok"
            description={`“${query}” için eşleşen anime bulunamadı. Farklı bir ad ya da tür dene.`}
            action={
              <Link href="/anime" className="text-sm font-semibold text-primary hover:underline">
                Kataloğa git
              </Link>
            }
            className="bg-card"
          />
        ) : (
          <div className="flex flex-col gap-6">
          {people.length > 0 ? (
            <section aria-label="Kullanıcılar" className="flex flex-col gap-2.5">
              <h2 className="screen-head flex items-center gap-2">
                <UserRound className="size-4 text-primary" aria-hidden="true" />
                Kullanıcılar
              </h2>
              <ul className="overflow-hidden rounded-surface border bg-card shadow-surface">
                {people.map((person) => (
                  <li key={person.username} className="border-b border-border/60 last:border-b-0">
                    <Link
                      href={`/u/${person.username}`}
                      className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50"
                    >
                      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-sm font-bold text-muted-foreground">
                        {person.image ? (
                          // eslint-disable-next-line @next/next/no-img-element -- küçük sabit avatar
                          <img src={person.image} alt="" className="size-full object-cover" />
                        ) : (
                          person.username.slice(0, 1).toLocaleUpperCase("tr")
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{person.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">@{person.username}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {lists.length > 0 ? (
            <section aria-label="Listeler" className="flex flex-col gap-2.5">
              <h2 className="screen-head flex items-center gap-2">
                <ListVideo className="size-4 text-primary" aria-hidden="true" />
                Listeler
              </h2>
              <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {lists.map((list) => (
                  <li key={list.id} className="min-w-0">
                    <Link
                      href={`/liste/${list.slug}`}
                      className="flex items-center gap-3 rounded-surface border bg-card px-3.5 py-3 shadow-surface transition-colors hover:bg-muted/50"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-item bg-secondary text-muted-foreground">
                        <ListVideo className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{list.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {list.ownerUsername ? `@${list.ownerUsername} · ` : ""}
                          {list.itemCount} anime
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-label="Sonuçlar" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="screen-head">{results.items.length} sonuç</h2>
              <Link
                href={`/anime?q=${encodeURIComponent(query)}`}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Katalogda süz
              </Link>
            </div>
            <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
              {results.items.map((anime, index) => (
                <li key={anime.id} className="min-w-0">
                  <AnimeCard anime={anime} fluid priority={index < 6} />
                </li>
              ))}
            </ul>
          </section>
          </div>
        )
      ) : (
        <section aria-label="Popüler animeler" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="size-4 text-primary" aria-hidden="true" />
            <h2 className="screen-head">Şu anda popüler</h2>
          </div>
          <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6">
            {trending.map((anime, index) => (
              <li key={anime.id} className="min-w-0">
                <AnimeCard anime={anime} fluid priority={index < 6} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
