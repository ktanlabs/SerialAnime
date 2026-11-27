import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ListPlus, Search, Star, X } from "lucide-react";
import { LIBRARY_STATUS_LABELS } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ButtonLink, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import {
  LIBRARY_SORTS,
  LIBRARY_SORT_LABELS,
  countLibrary,
  isLibraryFilter,
  isLibrarySort,
  listLibrary,
  type LibraryCounts,
  type LibraryFilter,
  type LibraryListItem,
  type LibrarySort,
} from "@/lib/library/library";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = { title: "Listelerim", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TAB_LABELS: Record<LibraryFilter, string> = {
  all: "Tümü",
  ...LIBRARY_STATUS_LABELS,
  liked: "Beğendiklerim",
  saved: "Kaydettiklerim",
};
const TAB_ORDER: LibraryFilter[] = ["all", "watching", "completed", "planned", "on_hold", "dropped", "liked", "saved"];
/** Tek istekte çizilen en fazla kart; sayaç bu sınıra dayanınca "+" ile gösterilir. */
const LIST_LIMIT = 120;

const RAIL = "no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8";

interface PageProps {
  searchParams: Promise<{ durum?: string; q?: string; sirala?: string }>;
}

/** Filtre, arama ve sıralamayı tek adreste toplar; her bağlantı diğerlerini korur. */
function libraryHref({
  filter,
  query,
  sort,
}: {
  filter: LibraryFilter;
  query: string;
  sort: LibrarySort;
}): string {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("durum", filter);
  if (query) params.set("q", query);
  if (sort !== "updated") params.set("sirala", sort);
  const search = params.toString();
  return search ? `/listelerim?${search}` : "/listelerim";
}

export default async function LibraryPage({ searchParams }: PageProps) {
  const { durum, q, sirala } = await searchParams;
  const filter: LibraryFilter = isLibraryFilter(durum) ? durum : "all";
  const query = (q ?? "").trim().slice(0, 80);
  const sort: LibrarySort = isLibrarySort(sirala) ? sirala : "updated";
  const user = await getSessionUser();

  if (!user) {
    return (
      <Page>
        <PageHeader eyebrow="Kütüphane" title="Listelerim" description="İzlediklerin, planların ve favorilerin." />
        <SignedOutCard
          icon={BookOpen}
          title="Listelerini görmek için giriş yap"
          description="İzleme durumun, beğendiklerin ve kaydettiklerin hesabında saklanır."
          bullets={[
            "İzlediklerini, planlarını ve yarıda bıraktıklarını tek yerde tut.",
            "Özel listeler oluştur, istersen herkese açık yap.",
            "Kaldığın bölüm ana sayfadaki raftan tek dokunuşla açılır.",
          ]}
          next="/listelerim"
        />
      </Page>
    );
  }

  let items: LibraryListItem[] = [];
  let counts: LibraryCounts | null = null;
  let failed = false;
  try {
    [items, counts] = await Promise.all([
      listLibrary(user.id, user.viewer, filter, LIST_LIMIT, { query: query || undefined, sort }),
      // Sayaçlar da aramaya uyar: listede 3 sonuç varken sekmede 120 yazmaz.
      countLibrary(user.id, user.viewer, query || undefined),
    ]);
  } catch {
    failed = true;
  }

  const watching = filter === "all" && !query ? items.filter((item) => item.status === "watching").length : 0;
  const overview = counts
    ? [
        { id: "watching" as const, label: "İzleniyor", value: counts.watching, color: "var(--primary)" },
        { id: "completed" as const, label: "Bitirildi", value: counts.completed, color: "var(--success)" },
        { id: "planned" as const, label: "Planlandı", value: counts.planned, color: "var(--mikan)" },
        { id: "on_hold" as const, label: "Beklemede", value: counts.on_hold, color: "var(--line-strong)" },
        { id: "dropped" as const, label: "Bırakıldı", value: counts.dropped, color: "var(--destructive)" },
      ]
    : [];
  const overviewTotal = overview.reduce((sum, entry) => sum + entry.value, 0);

  return (
    <Page width="wide" className="gap-5 sm:gap-7">
      <PageHeader
        eyebrow="Kütüphane"
        title="Listelerim"
        description="İzleme durumun, beğendiklerin ve kaydettiklerin tek yerde."
        actions={
          <ButtonLink href="/listelerim/listeler" variant="secondary" size="sm" icon={ListPlus}>
            Özel listeler
          </ButtonLink>
        }
      />

      {/* Kütüphane özeti: toplam, dağılım çubuğu ve durum bağlantıları tek panelde. */}
      {counts && overviewTotal > 0 ? (
        <section aria-label="Kütüphane özeti" className="glass-card p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="kicker">Durum dağılımı</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="display-title text-[2.1rem] tabular-nums sm:text-[2.5rem]">
                  {overviewTotal.toLocaleString("tr-TR")}
                </span>
                <span className="text-xs font-medium text-muted-foreground">anime</span>
              </p>
            </div>

            <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
              {overview.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={libraryHref({ filter: entry.id, query: "", sort })}
                    className="press inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden="true" />
                    {entry.label}
                    <span className="font-bold tabular-nums text-foreground">{entry.value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="mt-4 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-foreground/8"
            role="img"
            aria-label={overview.map((entry) => `${entry.label}: ${entry.value}`).join(", ")}
          >
            {overview.map((entry) =>
              entry.value > 0 ? (
                <span
                  key={entry.id}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{ width: `${(entry.value / overviewTotal) * 100}%`, backgroundColor: entry.color }}
                />
              ) : null,
            )}
          </div>
        </section>
      ) : null}

      <nav aria-label="Liste filtresi" className={cn(RAIL, "items-center")}>
        {TAB_ORDER.map((tab) => {
          const active = tab === filter;
          return (
            <Link
              key={tab}
              href={libraryHref({ filter: tab, query, sort })}
              aria-current={active ? "page" : undefined}
              className="chip"
            >
              {TAB_LABELS[tab]}
              {counts ? (
                <span className="text-[0.6875rem] font-bold tabular-nums opacity-70">{counts[tab]}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Arama ve sıralama mobilde üst çubuğun altına sabitlenir: uzun ızgarada
          kullanıcı yukarı dönmeden süzgeci değiştirebilir. */}
      <div className="sticky top-[calc(var(--header-h)+0.25rem)] z-20 -mx-4 flex flex-col gap-2 bg-background/85 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:static lg:z-auto lg:mx-0 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
        <form method="get" action="/listelerim" role="search" className="relative flex min-w-0 items-center lg:max-w-md lg:flex-1">
          {filter !== "all" ? <input type="hidden" name="durum" value={filter} /> : null}
          {sort !== "updated" ? <input type="hidden" name="sirala" value={sort} /> : null}
          <Search className="pointer-events-none absolute left-4 size-4 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            autoComplete="off"
            enterKeyHint="search"
            aria-label="Kütüphanende ara"
            placeholder="Kütüphanende ara"
            className="h-11 w-full min-w-0 rounded-full border border-foreground/12 bg-foreground/5 pl-11 pr-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus:border-primary focus:bg-foreground/8"
          />
        </form>

        <nav aria-label="Sıralama" className={cn(RAIL, "items-center lg:mx-0 lg:px-0")}>
          <span aria-hidden="true" className="shrink-0 pr-1 text-[0.6875rem] font-bold uppercase tracking-[0.09em] text-muted-foreground">
            Sırala
          </span>
          {LIBRARY_SORTS.map((option) => {
            const active = option === sort;
            return (
              <Link
                key={option}
                href={libraryHref({ filter, query, sort: option })}
                aria-current={active ? "page" : undefined}
                className="chip"
              >
                {LIBRARY_SORT_LABELS[option]}
              </Link>
            );
          })}
        </nav>
      </div>

      {!failed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-foreground/8 pb-2">
          <p role="status" className="text-[0.8125rem] text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">
              {items.length >= LIST_LIMIT ? `${LIST_LIMIT}+` : items.length}
            </span>{" "}
            {query ? `sonuç: “${query}”` : `${TAB_LABELS[filter]} anime`}
            {watching > 0 ? <span className="text-muted-foreground/80"> · {watching} tanesi izleniyor</span> : null}
          </p>
          {query ? (
            <Link
              href={libraryHref({ filter, query: "", sort })}
              className="press inline-flex h-8 items-center gap-1 rounded-full bg-foreground/8 pl-3 pr-2 text-xs font-semibold text-foreground hover:bg-foreground/14"
            >
              Aramayı temizle
              <X className="size-3" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      ) : null}

      {failed ? (
        <ErrorState
          title="Kütüphanen okunamadı"
          description="Sunucuya ulaşılamadı ya da sorgu yarıda kaldı. Tekrar denemek bu adresi yeniden yükler; süzgeç ve arama korunur."
          action={
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Animelere göz at
            </ButtonLink>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={query ? Search : filter === "all" ? BookOpen : ListPlus}
          title={
            query
              ? `“${query}” kütüphanende yok`
              : filter === "all"
                ? "Kütüphanen henüz boş"
                : `${TAB_LABELS[filter]} listende bir şey yok`
          }
          description={
            query
              ? "Başlığın tamamını yazmak zorunda değilsin: birkaç harf yeter. Başka bir durum sekmesinde de arayabilirsin."
              : filter === "all"
                ? "Bir animenin sayfasında “Listeme ekle”yi seç; durum seçtiğin anime burada, ilerlemesiyle birlikte görünür."
                : `Bu sekme yalnızca “${TAB_LABELS[filter]}” olarak işaretlediklerini gösterir. Animeleri durum seçerek buraya taşıyabilirsin.`
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {query || filter !== "all" ? (
                <ButtonLink href={libraryHref({ filter: "all", query: "", sort })} variant="secondary" size="sm">
                  {query ? "Aramayı temizle" : "Tümüne dön"}
                </ButtonLink>
              ) : null}
              <ButtonLink href="/anime" size="sm">
                Animelere göz at
              </ButtonLink>
            </div>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {items.map((item) => {
            const statusLabel = item.status ? LIBRARY_STATUS_LABELS[item.status] : null;
            return (
              <li key={item.id} className="min-w-0">
                <AnimeCard anime={item} fluid progress={item.progress} />

                {/* Kart altı künye: ilerleme ve kendi puanın; ikisi de yoksa satır çizilmez. */}
                {item.status === "watching" || item.rating !== null || (filter === "all" && statusLabel) ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.6875rem] font-semibold">
                    {item.status === "watching" ? (
                      <span className="inline-flex items-center rounded-full bg-foreground/8 px-2 py-0.5 tabular-nums text-foreground/85">
                        {item.episodesWatched}
                        {item.episodes ? ` / ${item.episodes}` : ""} bölüm
                      </span>
                    ) : filter === "all" && statusLabel ? (
                      <span className="inline-flex items-center rounded-full bg-foreground/8 px-2 py-0.5 text-muted-foreground">
                        {statusLabel}
                      </span>
                    ) : null}
                    {item.rating !== null ? (
                      <span
                        className="inline-flex items-center gap-0.5 tabular-nums text-muted-foreground"
                        aria-label={`Puanım: ${item.rating.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} / 5`}
                      >
                        <Star className="size-3 fill-current text-mikan" aria-hidden="true" />
                        {item.rating.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
