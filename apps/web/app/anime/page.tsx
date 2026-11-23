import type { Metadata } from "next";
import Link from "next/link";
import {
  ADULT_GENRE,
  BROWSE_QUERY_MAX,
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
import { ArrowRight, ChevronRight, LayoutGrid, List, SearchX, SlidersHorizontal, TriangleAlert, X } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { MoodCollections } from "@/components/home/MoodCollections";
import { ButtonLink, EmptyState, PageHeader, Page } from "@/components/ui/kit";
import { getViewer } from "@/lib/auth/viewer";
import { browseAnime } from "@/lib/catalog/catalog";
import { cn } from "@/lib/core/cn";
import { LIST_TIMEOUT_MS } from "@/lib/core/safe-data";
import { withTimeout } from "@/lib/core/with-timeout";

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
  "h-10 w-full min-w-0 appearance-none rounded-lg border border-border bg-card px-3 text-base text-foreground outline-none transition-colors hover:border-input focus:border-primary sm:w-auto sm:min-w-[9rem]";

const inputClass =
  "h-10 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:border-input focus:border-primary sm:w-auto sm:min-w-[12rem]";

interface FilterFieldsProps {
  filters: ReturnType<typeof parseBrowseFilters>;
  years: number[];
  mobile?: boolean;
}

/** Biçim / sezon / yıl / sıralama: tür seçimi üstteki çip şeridinde. */
function FilterFields({ filters, years, mobile = false }: FilterFieldsProps) {
  return (
    <div className={mobile ? "grid grid-cols-2 gap-2" : "flex flex-wrap items-center gap-2"}>
      <input
        type="search"
        name="q"
        defaultValue={filters.q ?? ""}
        placeholder="Başlıkta ara"
        aria-label="Başlıkta ara"
        maxLength={BROWSE_QUERY_MAX}
        enterKeyHint="search"
        className={cn(inputClass, mobile ? "col-span-2" : "sm:flex-1")}
      />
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
      {/* Tür çipten gelir; seçim form gönderiminde korunsun. */}
      <input type="hidden" name="tur" value={filters.genre ?? ""} />
      <button
        type="submit"
        className={cn(
          "press inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90",
          mobile && "col-span-2",
        )}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Uygula
      </button>
    </div>
  );
}

export default async function BrowsePage({ searchParams }: { searchParams: SearchParams }) {
  const viewer = await getViewer();
  const currentYear = new Date().getFullYear();
  const params = await searchParams;
  const filters = parseBrowseFilters(params, currentYear);
  // Görünüm tercihi adreste taşınır: süzgeçler ve sayfa numarası korunur, JS gerekmez.
  const view = params.gorunum === "liste" ? "liste" : "izgara";
  const withView = (href: string) => (view === "liste" ? `${href}${href.includes("?") ? "&" : "?"}gorunum=liste` : href);

  let result: Awaited<ReturnType<typeof browseAnime>> | null = null;
  try {
    // Katalog sayfası tüm gezinmenin temeli: sorgu askıda kalırsa sayfa kilitlenmesin,
    // hata durumu kendi "yeniden dene" eylemiyle açılsın.
    result = await withTimeout(browseAnime(viewer, filters), LIST_TIMEOUT_MS);
  } catch {
    result = null;
  }

  const genres = Object.entries(GENRE_LABELS);
  if (contentFilterFor(viewer).includeAdult) genres.push([ADULT_GENRE, ADULT_GENRE]);
  const years = Array.from({ length: currentYear + 2 - 1989 }, (_, index) => currentYear + 1 - index);

  const activeChips = [
    filters.q
      ? {
          label: `“${filters.q}”`,
          href: `/anime${browseQueryString({ ...filters, q: null }, 1)}`,
        }
      : null,
    filters.genre
      ? {
          label: labelOf(GENRE_LABELS, filters.genre) ?? filters.genre,
          href: `/anime${browseQueryString({ ...filters, genre: null }, 1)}`,
        }
      : null,
    filters.format
      ? {
          label: labelOf(FORMAT_LABELS, filters.format) ?? filters.format,
          href: `/anime${browseQueryString({ ...filters, format: null }, 1)}`,
        }
      : null,
    filters.season
      ? {
          label: labelOf(SEASON_LABELS, filters.season) ?? filters.season,
          href: `/anime${browseQueryString({ ...filters, season: null }, 1)}`,
        }
      : null,
    filters.year
      ? { label: String(filters.year), href: `/anime${browseQueryString({ ...filters, year: null }, 1)}` }
      : null,
  ].filter((chip): chip is { label: string; href: string } => chip !== null);

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Katalog"
        title="Animeler"
        description={`${genres.length} tür, 1989'dan bugüne. Süz, sırala, listene ekle.`}
        actions={
          hasBrowseFilters(filters) ? (
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Süzgeçleri temizle
            </ButtonLink>
          ) : null
        }
      />

      {!hasBrowseFilters(filters) ? (
        <section aria-label="Koleksiyonlar" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <p className="eyebrow">Koleksiyonlar</p>
              <h2 className="mt-0.5 text-[1.2rem] font-semibold tracking-[-0.03em] sm:text-[1.35rem]">
                Ne izleyeceğine karar ver
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">Duyguna göre seçilmiş tür kapıları</p>
          </div>
          <MoodCollections />
        </section>
      ) : null}

      {/* Tür şeridi: en sık kullanılan süzgeç, tek dokunuş. */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
        <Link
          href={`/anime${browseQueryString({ ...filters, genre: null }, 1)}`}
          aria-current={!filters.genre ? "page" : undefined}
          className={cn(
            "press flex h-11 shrink-0 items-center rounded-lg px-3.5 text-sm font-medium",
            !filters.genre
              ? "bg-accent-soft text-primary ring-1 ring-inset ring-primary/30"
              : "border border-border text-muted-foreground hover:border-input hover:text-foreground",
          )}
        >
          Tümü
        </Link>
        {genres.map(([value, label]) => {
          const active = filters.genre === value;
          return (
            <Link
              key={value}
              href={`/anime${browseQueryString({ ...filters, genre: active ? null : value }, 1)}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press flex h-11 shrink-0 items-center rounded-lg px-3.5 text-sm font-medium",
                active
                  ? "bg-accent-soft text-primary ring-1 ring-inset ring-primary/30"
                  : "border border-border text-muted-foreground hover:border-input hover:text-foreground",
              )}
            >
              {label}
            </Link>
          );
        })}
      </div>

      {/* Masaüstü: yapışkan süzgeç çubuğu. Kart yerine ince bir kural kullanır:
          çubuk sayfanın üstünde durur ama ekstra kutu kalabalığı yaratmaz. */}
      <div className="hidden lg:block">
        <form
          method="get"
          action="/anime"
          className="sticky top-[calc(var(--header-h)+0.5rem)] z-20 flex flex-wrap items-center gap-2 border-b border-border bg-background/95 py-2.5 backdrop-blur-sm"
        >
          <FilterFields filters={filters} years={years} />
          {activeChips.length > 0 ? (
            <ul className="ml-auto flex flex-wrap items-center gap-1.5" aria-label="Etkin süzgeçler">
              {activeChips.map((chip) => (
                <li key={chip.label}>
                  <Link
                    href={chip.href}
                    className="press inline-flex items-center gap-1 rounded-[0.375rem] border border-input px-2 py-1 text-xs font-medium text-foreground hover:bg-muted"
                    aria-label={`${chip.label} süzgecini kaldır`}
                  >
                    {chip.label}
                    <X className="size-3" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </form>
      </div>

      {/* Mobil: sıralama şeridi + katlanır süzgeç paneli. */}
      <div className="flex flex-col gap-2 lg:hidden">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          {BROWSE_SORTS.map((sort) => (
            <Link
              key={sort}
              href={`/anime${browseQueryString({ ...filters, sort }, 1)}`}
              aria-current={filters.sort === sort ? "page" : undefined}
              className={cn(
                "press flex h-8 shrink-0 items-center rounded-lg px-3 text-xs font-semibold",
                filters.sort === sort ? "bg-accent-soft text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {BROWSE_SORT_LABELS[sort]}
            </Link>
          ))}
        </div>

        <details className="group rounded-xl border border-border bg-card">
          <summary className="press flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
              Biçim, sezon, yıl
              {activeChips.length > 0 ? (
                <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[0.65rem] font-bold text-primary">
                  {activeChips.length}
                </span>
              ) : null}
            </span>
            <span className="text-xs font-medium text-muted-foreground group-open:hidden">Aç</span>
            <span className="hidden text-xs font-medium text-muted-foreground group-open:inline">Kapat</span>
          </summary>
          <div className="border-t border-border p-3">
            <form method="get" action="/anime">
              <FilterFields filters={filters} years={years} mobile />
            </form>
            {activeChips.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Etkin süzgeçler">
                {activeChips.map((chip) => (
                  <li key={chip.label}>
                    <Link
                      href={chip.href}
                      className="inline-flex items-center gap-1 rounded-[0.375rem] border border-input px-2 py-1 text-xs font-medium"
                    >
                      {chip.label}
                      <X className="size-3" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      </div>

      {result === null ? (
        <EmptyState
          icon={TriangleAlert}
          title="Liste şu an yüklenemiyor"
          description="Katalog verisi alınamadı. Sayfayı yenilemek çoğu zaman yeterli olur; süzgeçlerin korunur."
          action={
            <ButtonLink href={`/anime${browseQueryString(filters, filters.page)}`} variant="secondary" size="sm">
              Yeniden dene
            </ButtonLink>
          }
        />
      ) : result.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Eşleşen anime yok"
          description="Bu süzgeçlerle sonuç bulunamadı. Türü ya da yılı gevşetip tekrar dene."
          action={
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Tüm kataloğa dön
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
            <p className="text-sm">
              <span className="font-semibold tabular-nums">{result.items.length}</span>{" "}
              <span className="text-muted-foreground">sonuç · {BROWSE_SORT_LABELS[filters.sort]}</span>
            </p>
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted-foreground">Sayfa {filters.page}</p>
              <div className="flex items-center gap-0.5 rounded-lg bg-muted/50 p-0.5 ring-1 ring-foreground/8" role="group" aria-label="Görünüm">
                {[
                  { id: "izgara", label: "Izgara görünümü", icon: LayoutGrid, href: `/anime${browseQueryString(filters, filters.page)}` },
                  { id: "liste", label: "Liste görünümü", icon: List, href: withView(`/anime${browseQueryString(filters, filters.page)}`) },
                ].map((option) => {
                  const Icon = option.icon;
                  const active = view === option.id;
                  return (
                    <Link
                      key={option.id}
                      href={option.href}
                      aria-label={option.label}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "press grid size-8 place-items-center rounded-md transition-colors",
                        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
          {view === "liste" ? (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl bg-card ring-1 ring-foreground/8">
              {result.items.map((anime) => (
                <li key={anime.id} className="reveal">
                  <Link
                    href={`/anime/${anime.slug}`}
                    className="press group flex items-center gap-3 p-3 hover:bg-muted/40"
                  >
                    <span
                      className="relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-md bg-muted"
                      style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                    >
                      {anime.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- liste görünümünde 48px sabit afiş
                        <img src={anime.coverUrl} alt="" className="size-full object-cover" loading="lazy" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-sm font-semibold">{anime.title}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        {[labelOf(FORMAT_LABELS, anime.format), anime.seasonYear]
                          .filter(Boolean)
                          .join(" · ")}
                        {anime.episodes ? ` · ${anime.episodes} bölüm` : ""}
                        {anime.averageScore ? (
                          <span className="font-semibold tabular-nums text-foreground">
                            {(anime.averageScore / 20).toFixed(1)}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {result.items.map((anime, index) => (
                <li key={anime.id} className="reveal">
                  <AnimeCard anime={anime} priority={index < 6} fluid />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {result && (filters.page > 1 || result.hasMore) ? (
        <nav aria-label="Sayfalar" className="flex items-center justify-between gap-2 border-t border-border pt-4">
          {filters.page > 1 ? (
            <ButtonLink href={withView(`/anime${browseQueryString(filters, filters.page - 1)}`)} variant="secondary" size="sm">
              Önceki
            </ButtonLink>
          ) : (
            <span />
          )}
          <span className="text-sm tabular-nums text-muted-foreground">Sayfa {filters.page}</span>
          {result.hasMore ? (
            <ButtonLink href={withView(`/anime${browseQueryString(filters, filters.page + 1)}`)} variant="secondary" size="sm">
              Sonraki
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <p className="flex flex-wrap items-center justify-center gap-1 text-center text-xs text-muted-foreground">
        Aradığın anime yok mu?
        <Link href="/hata-bildir" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
          Eksik animeyi bildir
          <ArrowRight className="size-3" aria-hidden="true" />
        </Link>
      </p>
    </Page>
  );
}
