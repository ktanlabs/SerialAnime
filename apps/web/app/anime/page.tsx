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
import { ChevronDown, SearchX, SlidersHorizontal, X } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ButtonLink, EmptyState, PageHeader, Panel } from "@/components/ui/kit";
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

const selectClass =
  "h-11 w-full min-w-[8.5rem] shrink-0 appearance-none rounded-full border border-line bg-surface px-4 text-sm font-medium text-fg shadow-sm outline-none transition-colors hover:border-line-strong focus:border-accent";

interface FilterFieldsProps {
  filters: ReturnType<typeof parseBrowseFilters>;
  genres: [string, string][];
  years: number[];
  mobile?: boolean;
}

/** Süzgeç alanları: mobilde iki sütunlu kompakt ızgara, masaüstünde tek satır. */
function FilterFields({ filters, genres, years, mobile = false }: FilterFieldsProps) {
  const select = mobile
    ? "h-11 w-full min-w-0 appearance-none rounded-xl border border-line bg-surface px-3 text-sm font-medium text-fg outline-none focus:border-accent"
    : selectClass;

  return (
    <div className={mobile ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2"}>
      <select name="tur" defaultValue={filters.genre ?? ""} aria-label="Tür" className={select}>
        <option value="">Tüm türler</option>
        {genres.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <select name="bicim" defaultValue={filters.format ?? ""} aria-label="Biçim" className={select}>
        <option value="">Tüm biçimler</option>
        {Object.entries(FORMAT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <select name="sezon" defaultValue={filters.season ?? ""} aria-label="Sezon" className={select}>
        <option value="">Tüm sezonlar</option>
        {Object.entries(SEASON_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <select name="yil" defaultValue={filters.year ? String(filters.year) : ""} aria-label="Yıl" className={select}>
        <option value="">Tüm yıllar</option>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
      <select name="sirala" defaultValue={filters.sort} aria-label="Sıralama" className={select}>
        {BROWSE_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {BROWSE_SORT_LABELS[sort]}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className={mobile
          ? "accent-gradient col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-accent-fg active:scale-[0.99]"
          : "accent-gradient inline-flex h-11 min-w-[8.5rem] shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold text-accent-fg shadow-sm transition-transform active:scale-[0.98]"}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Sonuçları göster
      </button>
    </div>
  );
}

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

      {/* Mobil: hızlı sıralama + katlanabilir süzgeç paneli */}
      <div className="lg:hidden">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {BROWSE_SORTS.map((sort) => (
            <Link
              key={sort}
              href={`/anime${browseQueryString({ ...filters, sort }, 1)}`}
              aria-current={filters.sort === sort ? "page" : undefined}
              className={
                filters.sort === sort
                  ? "flex h-9 shrink-0 items-center rounded-full bg-fg px-3.5 text-xs font-semibold text-canvas"
                  : "flex h-9 shrink-0 items-center rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-muted"
              }
            >
              {BROWSE_SORT_LABELS[sort]}
            </Link>
          ))}
        </div>

        <details className="group mt-2 rounded-2xl border border-line bg-surface shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-accent" aria-hidden="true" />
              Süzgeçler
              {hasBrowseFilters(filters) ? (
                <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[0.65rem] font-bold text-accent">
                  {[filters.genre, filters.format, filters.season, filters.year].filter(Boolean).length}
                </span>
              ) : null}
            </span>
            <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="border-t border-line p-3">
            <form method="get" action="/anime">
              <FilterFields filters={filters} genres={genres} years={years} mobile />
            </form>
          </div>
        </details>
      </div>

      <Panel tone="sunken" className={hasBrowseFilters(filters) ? "p-3 sm:p-4" : "hidden p-3 sm:p-4 lg:block"}>
        <form method="get" action="/anime" className="hidden lg:block">
          <FilterFields filters={filters} genres={genres} years={years} />
        </form>

        {hasBrowseFilters(filters) ? (
          <ul className="mt-0 flex flex-wrap items-center gap-1.5 lg:mt-3" aria-label="Etkin süzgeçler">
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
          <ul className="grid grid-cols-2 gap-x-2.5 gap-y-5 sm:grid-cols-3 sm:gap-x-3 sm:gap-y-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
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
