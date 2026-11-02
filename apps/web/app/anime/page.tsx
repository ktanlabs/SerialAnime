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
  parseBrowseFilters,
} from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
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

const selectClass = "h-11 w-full rounded-card border border-line bg-surface-2 px-3 text-base";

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
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Animeler</h1>

      <form method="get" action="/anime" className="grid grid-cols-2 gap-2">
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
        <button type="submit" className="h-11 rounded-full bg-accent text-sm font-semibold text-accent-fg">
          Filtrele
        </button>
      </form>

      {hasBrowseFilters(filters) ? (
        <Link href="/anime" className="self-start text-sm font-semibold text-accent">
          Süzgeçleri temizle
        </Link>
      ) : null}

      {result === null ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Liste şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : result.items.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Bu süzgeçlerle eşleşen anime bulunamadı.
        </p>
      ) : (
        <ul className="flex flex-wrap justify-center gap-x-3 gap-y-5 sm:justify-start">
          {result.items.map((anime, index) => (
            <li key={anime.id} className="shrink-0">
              <AnimeCard anime={anime} priority={index < 4} />
            </li>
          ))}
        </ul>
      )}

      {result && (filters.page > 1 || result.hasMore) ? (
        <nav aria-label="Sayfalar" className="flex items-center justify-between gap-2">
          {filters.page > 1 ? (
            <Link href={`/anime${browseQueryString(filters, filters.page - 1)}`} className="flex h-11 items-center rounded-full bg-surface-2 px-5 text-sm font-semibold">
              Önceki
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">Sayfa {filters.page}</span>
          {result.hasMore ? (
            <Link href={`/anime${browseQueryString(filters, filters.page + 1)}`} className="flex h-11 items-center rounded-full bg-surface-2 px-5 text-sm font-semibold">
              Sonraki
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
