import type { Metadata } from "next";
import Link from "next/link";
import {
  ADULT_GENRE,
  BROWSE_SORTS,
  BROWSE_SORT_LABELS,
  FORMAT_LABELS,
  GENRE_LABELS,
  SEASON_LABELS,
  browseQueryString,
  contentFilterFor,
  hasBrowseFilters,
  labelOf,
  parseBrowseFilters,
} from "@serialanime/shared";
import { SearchX, SlidersHorizontal, X } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ButtonLink, EmptyState, PageHeader, Panel, TabsNav } from "@/components/ui/kit";
import { getViewer } from "@/lib/auth/viewer";
import { browseAnime } from "@/lib/catalog/catalog";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const filters = parseBrowseFilters(await searchParams, new Date().getFullYear());
  return {
    title: "Animeler",
    description: "Tüm animeleri türe, sezona, yıla ve biçime göre keşfet.",
    // Süzgeç/sayfa kombinasyonları dizine girmesin; yalnızca süzgeçsiz ilk sayfa indekslenir.
    robots: hasBrowseFilters(filters) ? { index: false, follow: true } : undefined,
  };
}

/** Sayfa üstündeki hızlı tür kısayolları (süzgeç panelinin en çok kullanılan seçenekleri). */
const QUICK_GENRES = ["Action", "Comedy", "Drama", "Fantasy", "Romance", "Sci-Fi", "Slice of Life", "Mystery"] as const;

const selectClass =
  "h-11 w-full min-w-[8.5rem] shrink-0 appearance-none rounded-full border border-line bg-surface px-4 text-sm font-medium text-fg shadow-sm outline-none transition-colors hover:border-line-strong focus:border-accent";

function FilterChip({ label, href }: { label: string; href: string }) {
  return (
    <li>
      <Link
        href={href}
        className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition-colors hover:border-accent"
        aria-label={`${label} süzgecini kaldır`}
      >
        {label}
        <X className="size-3" aria-hidden="true" />
      </Link>
    </li>
  );
}

export default async function BrowsePage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await getViewer();
  const currentYear = new Date().getFullYear();
  const filters = parseBrowseFilters(await searchParams, currentYear);

  let result: Awaited<ReturnType<typeof browseAnime>> | null = null;
  try {
    result = await browseAnime(viewer, filters);
  } catch {
    result = null;
  }

  const genres = Object.entries(GENRE_LABELS);
  if (contentFilterFor(viewer).includeAdult) genres.push([ADULT_GENRE, ADULT_GENRE]);
  const years = Array.from({ length: currentYear + 2 - 1989 }, (_, index) => currentYear + 1 - index);

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Katalog"
        title="Animeler"
        description="Tür, sezon, yıl ve biçime göre süz; kendi izleme listene ekle."
        actions={
          hasBrowseFilters(filters) ? (
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Süzgeçleri temizle
            </ButtonLink>
          ) : null
        }
      />

      <TabsNav
        label="Hızlı tür seçimi"
        items={[
          { href: "/anime", label: "Tümü", active: filters.genre === null },
          ...QUICK_GENRES.map((genre) => ({
            href: `/anime?tur=${encodeURIComponent(genre)}`,
            label: labelOf(GENRE_LABELS, genre) ?? genre,
            active: filters.genre === genre,
          })),
        ]}
      />

      <Panel tone="sunken" className="p-3 sm:p-4">
        <form method="get" action="/anime" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
          <select name="tur" defaultValue={filters.genre ?? ""} aria-label="Tür" className={selectClass}>
            <option value="">Tüm türler</option>
            {genres.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select name="bicim" defaultValue={filters.format ?? ""} aria-label="Biçim" className={selectClass}>
            <option value="">Tüm biçimler</option>
            {Object.entries(FORMAT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select name="sezon" defaultValue={filters.season ?? ""} aria-label="Sezon" className={selectClass}>
            <option value="">Tüm sezonlar</option>
            {Object.entries(SEASON_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select name="yil" defaultValue={filters.year ? String(filters.year) : ""} aria-label="Yıl" className={selectClass}>
            <option value="">Tüm yıllar</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <select name="sirala" defaultValue={filters.sort} aria-label="Sıralama" className={selectClass}>
            {BROWSE_SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {BROWSE_SORT_LABELS[sort]}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="accent-gradient inline-flex h-11 min-w-[8.5rem] shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-accent-fg shadow-sm transition-transform active:scale-[0.98]"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Filtrele
          </button>
        </form>

        {hasBrowseFilters(filters) ? (
          <ul className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Etkin süzgeçler">
            {filters.genre ? (
              <FilterChip label={labelOf(GENRE_LABELS, filters.genre) ?? filters.genre} href={`/anime${browseQueryString({ ...filters, genre: null }, 1)}`} />
            ) : null}
            {filters.format ? (
              <FilterChip label={labelOf(FORMAT_LABELS, filters.format) ?? filters.format} href={`/anime${browseQueryString({ ...filters, format: null }, 1)}`} />
            ) : null}
            {filters.season ? (
              <FilterChip label={labelOf(SEASON_LABELS, filters.season) ?? filters.season} href={`/anime${browseQueryString({ ...filters, season: null }, 1)}`} />
            ) : null}
            {filters.year ? (
              <FilterChip label={String(filters.year)} href={`/anime${browseQueryString({ ...filters, year: null }, 1)}`} />
            ) : null}
          </ul>
        ) : null}
      </Panel>

      {result === null ? (
        <Panel role="status" className="text-sm text-muted">
          Liste şu an yüklenemiyor. Biraz sonra tekrar dene.
        </Panel>
      ) : result.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Eşleşen anime yok"
          description="Bu süzgeçlerle sonuç bulunamadı. Süzgeçleri gevşetip tekrar dene."
          action={
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Süzgeçleri temizle
            </ButtonLink>
          }
        />
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
            <span className="font-semibold text-fg">{result.items.length} sonuç</span>
            <span aria-hidden="true">·</span>
            <span>sayfa {filters.page}</span>
            <span aria-hidden="true">·</span>
            <span>{BROWSE_SORT_LABELS[filters.sort]}</span>
          </p>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {result.items.map((anime, index) => (
              <li key={anime.id}>
                <AnimeCard anime={anime} priority={index < 4} fluid />
              </li>
            ))}
          </ul>
        </>
      )}

      {result && (filters.page > 1 || result.hasMore) ? (
        <nav aria-label="Sayfalar" className="flex items-center justify-between gap-2 border-t border-line pt-4">
          {filters.page > 1 ? (
            <ButtonLink href={`/anime${browseQueryString(filters, filters.page - 1)}`} variant="secondary" size="sm">
              Önceki sayfa
            </ButtonLink>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">Sayfa {filters.page}</span>
          {result.hasMore ? (
            <ButtonLink href={`/anime${browseQueryString(filters, filters.page + 1)}`} variant="secondary" size="sm">
              Sonraki sayfa
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <p className="text-center text-xs text-muted">
        Anime bulamadın mı?{" "}
        <Link href="/hata-bildir" className="font-semibold text-accent">
          Eksik animeyi bildir
        </Link>
        .
      </p>
    </div>
  );
}
