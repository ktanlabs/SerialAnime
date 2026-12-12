import type { Metadata } from "next";
import type { ReactNode } from "react";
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
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  SearchX,
  SlidersHorizontal,
  Star,
  TriangleAlert,
  X,
} from "lucide-react";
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
type Filters = ReturnType<typeof parseBrowseFilters>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const filters = parseBrowseFilters(await searchParams, new Date().getFullYear());
  return {
    title: "Animeler",
    description: "Tüm animeleri türe, sezona, yıla ve biçime göre keşfet.",
    // Süzgeç/sayfa kombinasyonları dizine girmesin; yalnızca süzgeçsiz ilk sayfa indekslenir.
    robots: hasBrowseFilters(filters) ? { index: false, follow: true } : undefined,
  };
}

/* ---------------------------------------------------------------------------
   Süzgeç yüzeyleri

   Katalog bir arama yüzeyidir: alanlar kapsül, seçimler çip. Her kontrolün
   dokunma hedefi 44 px; klavye odağı görünür halka ile kalır.
   ------------------------------------------------------------------------- */

const CONTROL =
  "field h-11 min-w-0 appearance-none px-4 text-[0.9375rem] font-medium text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring";

const RAIL = "no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5";

interface SelectFieldProps {
  name: string;
  label: string;
  value: string;
  children: ReactNode;
}

/** Kapsül seçim: görünen ok, tarayıcının okunu değiştirir; hedef alanın tamamıdır. */
function SelectField({ name, label, value, children }: SelectFieldProps) {
  return (
    <span className="relative flex min-w-0 flex-1 items-center sm:flex-none">
      <select name={name} defaultValue={value} aria-label={label} className={cn(CONTROL, "w-full cursor-pointer pr-9 sm:w-auto")}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 size-3.5 text-muted-foreground" aria-hidden="true" />
    </span>
  );
}

interface FilterFieldsProps {
  filters: Filters;
  years: number[];
  /** `panel`: mobil çekmecedeki iki sütunlu düzen. */
  layout?: "bar" | "panel";
}

/** Başlık araması: her genişlikte görünür kalan birincil alan. */
function SearchField({ filters }: { filters: Filters }) {
  return (
    <span className="relative flex min-w-0 flex-1 items-center sm:min-w-[13rem]">
      <Search className="pointer-events-none absolute left-4 size-4 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        name="q"
        defaultValue={filters.q ?? ""}
        placeholder="Başlıkta ara"
        aria-label="Başlıkta ara"
        maxLength={BROWSE_QUERY_MAX}
        enterKeyHint="search"
        className={cn(CONTROL, "w-full pl-11 font-normal")}
      />
    </span>
  );
}

/**
 * Biçim + sezon + yıl.
 *
 * Sıralama burada yok: o tek dokunuşluk bir eksen, kendi çip şeridinde durur.
 * Form gönderiminde mevcut sıralama gizli alanla korunur; sayfa numarası
 * gönderilmez, yeni arama her zaman ilk sayfadan başlar.
 */
function FilterFields({ filters, years, layout = "bar" }: FilterFieldsProps) {
  const panel = layout === "panel";
  return (
    <>
      <div
        className={cn(
          panel
            ? "grid grid-cols-2 gap-2"
            : "hidden min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex",
        )}
      >
        <SelectField name="bicim" label="Biçim" value={filters.format ?? ""}>
          <option value="">Tüm biçimler</option>
          {Object.entries(FORMAT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField name="sezon" label="Sezon" value={filters.season ?? ""}>
          <option value="">Tüm sezonlar</option>
          {Object.entries(SEASON_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField name="yil" label="Yıl" value={filters.year ? String(filters.year) : ""}>
          <option value="">Tüm yıllar</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </SelectField>

        {panel ? (
          <button
            type="submit"
            className="press col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Uygula
          </button>
        ) : null}
      </div>

      {/* Tür ve sıralama kendi çiplerinden gelir; gönderimde korunurlar. */}
      <input type="hidden" name="tur" value={filters.genre ?? ""} />
      <input type="hidden" name="sirala" value={filters.sort} />
    </>
  );
}

/** Tür kapıları: kataloğun en sık kullanılan süzgeci, tek dokunuş. */
function GenreRail({ filters, genres }: { filters: Filters; genres: [string, string][] }) {
  return (
    <nav aria-label="Türler" className={RAIL}>
      <Link
        href={`/anime${browseQueryString({ ...filters, genre: null }, 1)}`}
        aria-current={!filters.genre ? "page" : undefined}
        className="chip"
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
            className="chip"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Sıralama: üç eksen, her biri tek bağlantı. */
function SortRail({ filters }: { filters: Filters }) {
  return (
    <nav aria-label="Sıralama" className={cn(RAIL, "items-center")}>
      <span aria-hidden="true" className="shrink-0 pr-1 text-[0.6875rem] font-bold uppercase tracking-[0.09em] text-muted-foreground">
        Sırala
      </span>
      {BROWSE_SORTS.map((sort) => (
        <Link
          key={sort}
          href={`/anime${browseQueryString({ ...filters, sort }, 1)}`}
          aria-current={filters.sort === sort ? "page" : undefined}
          className="chip"
        >
          {BROWSE_SORT_LABELS[sort]}
        </Link>
      ))}
    </nav>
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

  const genres = Object.entries(GENRE_LABELS) as [string, string][];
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

  // Formdaki denetimsiz alanlar adres değişince sunucudan gelen değere dönsün.
  const formKey = browseQueryString(filters, filters.page) || "ilk";
  const narrowed = hasBrowseFilters(filters);

  return (
    <Page width="wide" className="gap-5 sm:gap-7">
      <section className="relative overflow-hidden rounded-surface border bg-card p-4 shadow-surface sm:p-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/12 blur-2xl"
        />
        <PageHeader
          eyebrow="Keşfet"
          title="Animeler"
          description={`${genres.length} tür, 1989'dan bugüne. Ara, süz ve listene ekle.`}
          actions={
            narrowed ? (
              <ButtonLink href="/anime" variant="secondary" size="sm">
                Süzgeçleri temizle
              </ButtonLink>
            ) : null
          }
        />
      </section>

      {!narrowed ? (
        <section aria-label="Koleksiyonlar" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <p className="kicker">Koleksiyonlar</p>
              <h2 className="screen-head mt-1">Ne izleyeceğine karar ver</h2>
            </div>
            <p className="text-xs text-muted-foreground">Duyguna göre seçilmiş tür kapıları</p>
          </div>
          <MoodCollections />
        </section>
      ) : null}

      {/* Süzgeç yüzeyi: arama kapsülü, kapsül seçimler, tek eylem. */}
      <section aria-label="Arama ve süzgeçler" className="flex flex-col gap-2.5 rounded-surface border bg-card/60 p-2.5 sm:p-3">
        <form
          key={formKey}
          method="get"
          action="/anime"
          className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:sticky lg:top-[calc(var(--header-h)+0.5rem)] lg:z-20 lg:flex-nowrap lg:rounded-control lg:border lg:bg-background/90 lg:p-1.5 lg:shadow-surface lg:backdrop-blur-xl"
        >
          <SearchField filters={filters} />
          <FilterFields filters={filters} years={years} />

          <button
            type="submit"
            className="press hidden h-11 shrink-0 items-center justify-center gap-2 rounded-control bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover sm:inline-flex"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Uygula
          </button>

          {/* Mobil: biçim/sezon/yıl ikincil; arama her zaman açık kalır. */}
          <details className="group sm:hidden">
            <summary className="field press flex h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" />
                Biçim, sezon, yıl
                {activeChips.length > 0 ? (
                  <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[0.6875rem] font-bold tabular-nums text-primary-foreground">
                    {activeChips.length}
                  </span>
                ) : null}
              </span>
              <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="mt-2 flex flex-col gap-2">
              <FilterFields filters={filters} years={years} layout="panel" />
            </div>
          </details>

          {activeChips.length > 0 ? (
            <ul className="flex flex-wrap items-center gap-1.5 sm:ml-auto lg:flex-nowrap" aria-label="Etkin süzgeçler">
              {activeChips.map((chip) => (
                <li key={chip.label}>
                  <Link
                    href={chip.href}
                    className="press inline-flex h-8 items-center gap-1 rounded-item bg-secondary pl-3 pr-2 text-xs font-semibold text-foreground hover:bg-accent"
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

        <SortRail filters={filters} />
      </section>

      <GenreRail filters={filters} genres={genres} />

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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/8 pb-2">
            <p role="status" className="text-[0.8125rem] text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{result.items.length}</span> sonuç
              {filters.q ? <> · “{filters.q}”</> : null}
            </p>
            <div className="flex items-center gap-2.5">
              <p className="text-[0.6875rem] font-bold uppercase tracking-[0.09em] text-muted-foreground">
                Sayfa <span className="tabular-nums text-foreground">{filters.page}</span>
              </p>
              <div className="flex items-center gap-0.5 rounded-control border bg-secondary p-1" role="group" aria-label="Görünüm">
                {[
                  { id: "izgara", label: "Izgara görünümü", icon: LayoutGrid, href: withView(`/anime${browseQueryString(filters, filters.page)}`) },
                  { id: "liste", label: "Liste görünümü", icon: List, href: withView(`/anime${browseQueryString(filters, filters.page)}`) },
                ].map((option) => {
                  const Icon = option.icon;
                  const active = view === option.id;
                  // Izgara bağlantısı adreste `gorunum` taşımaz: varsayılan görünüm.
                  const href = option.id === "izgara" ? `/anime${browseQueryString(filters, filters.page)}` : option.href;
                  return (
                    <Link
                      key={option.id}
                      href={href}
                      aria-label={option.label}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "press grid size-8 place-items-center rounded-full transition-colors",
                        active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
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
            <ul className="overflow-hidden rounded-surface border bg-card shadow-surface divide-y divide-border">
              {result.items.map((anime) => {
                const meta = [
                  labelOf(FORMAT_LABELS, anime.format),
                  anime.seasonYear ? String(anime.seasonYear) : null,
                  anime.episodes ? `${anime.episodes} bölüm` : null,
                ].filter((part): part is string => Boolean(part));
                const score = anime.averageScore ? (anime.averageScore / 20).toFixed(1) : null;
                const genreLine = (anime.genres ?? []).slice(0, 2).map((genre) => labelOf(GENRE_LABELS, genre) ?? genre);
                return (
                  <li key={anime.id} className="reveal">
                    <Link href={`/anime/${anime.slug}`} className="press group flex items-center gap-3 p-2.5 hover:bg-accent">
                      <span
                        className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-control border bg-muted"
                        style={anime.coverColor ? { backgroundColor: anime.coverColor } : undefined}
                      >
                        {anime.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- liste satırında 44px sabit afiş
                          <img src={anime.coverUrl} alt="" className="size-full object-cover" loading="lazy" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-[0.875rem] font-semibold tracking-[-0.01em] text-foreground">
                          {anime.title}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[0.6875rem] font-medium text-muted-foreground">
                          {meta.map((part, index) => (
                            <span key={part} className="inline-flex items-center gap-1.5">
                              {index > 0 ? <span aria-hidden="true" className="size-0.5 rounded-full bg-current" /> : null}
                              {part}
                            </span>
                          ))}
                        </span>
                        {genreLine.length > 0 ? (
                          <span className="mt-1 hidden truncate text-[0.6875rem] text-muted-foreground/80 sm:block">
                            {genreLine.join(" · ")}
                          </span>
                        ) : null}
                      </span>
                      {score ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-item bg-secondary px-2 py-1 text-[0.75rem] font-bold tabular-nums text-foreground">
                          <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                          <span className="sr-only">Puan</span>
                          {score}
                        </span>
                      ) : null}
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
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
        <nav aria-label="Sayfalar" className="flex items-center justify-between gap-2">
          {filters.page > 1 ? (
            <ButtonLink
              href={withView(`/anime${browseQueryString(filters, filters.page - 1)}`)}
              variant="secondary"
              size="sm"
              className="gap-1.5 rounded-full"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              Önceki
            </ButtonLink>
          ) : (
            <span aria-hidden="true" className="size-9" />
          )}
          <p className="text-[0.8125rem] text-muted-foreground">
            Sayfa <span className="font-semibold tabular-nums text-foreground">{filters.page}</span>
          </p>
          {result.hasMore ? (
            <ButtonLink
              href={withView(`/anime${browseQueryString(filters, filters.page + 1)}`)}
              variant="secondary"
              size="sm"
              className="gap-1.5 rounded-full"
            >
              Sonraki
              <ChevronRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          ) : (
            <span aria-hidden="true" className="size-9" />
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
