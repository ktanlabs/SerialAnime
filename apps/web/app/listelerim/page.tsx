import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ListPlus, Search, Star, X } from "lucide-react";
import { LIBRARY_STATUS_LABELS } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ButtonLink, Callout, EmptyState, Page, PageHeader, TabsNav } from "@/components/ui/kit";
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
        { id: "on_hold" as const, label: "Beklemede", value: counts.on_hold, color: "var(--muted-foreground)" },
        { id: "dropped" as const, label: "Bırakıldı", value: counts.dropped, color: "var(--destructive)" },
      ]
    : [];
  const overviewTotal = overview.reduce((sum, entry) => sum + entry.value, 0);

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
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

      {/* Kütüphane özeti: sayaçlar sekme metnine gömülü kalmaz, tek bakışta dağılımı gösterir. */}
      {counts && overviewTotal > 0 ? (
        <section
          aria-label="Kütüphane özeti"
          className="grid gap-4 rounded-xl bg-muted/30 p-4 ring-1 ring-foreground/8 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-6 sm:p-5"
        >
          <div className="flex items-baseline gap-2 sm:flex-col sm:items-start sm:gap-0.5">
            <p className="text-[1.9rem] leading-none font-semibold tracking-[-0.04em] tabular-nums">
              {overviewTotal}
            </p>
            <p className="text-xs text-muted-foreground">kütüphanede anime</p>
          </div>

          <div className="min-w-0">
            <div
              className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
              role="img"
              aria-label={overview.map((entry) => `${entry.label}: ${entry.value}`).join(", ")}
            >
              {overview.map((entry) =>
                entry.value > 0 ? (
                  <span
                    key={entry.id}
                    style={{ width: `${(entry.value / overviewTotal) * 100}%`, backgroundColor: entry.color }}
                  />
                ) : null,
              )}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {overview.map((entry) => (
                <li key={entry.id}>
                  <Link
                    href={libraryHref({ filter: entry.id, query: "", sort })}
                    className="press inline-flex items-center gap-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground"
                  >
                    <span className="size-2 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden="true" />
                    {entry.label}
                    <span className="font-semibold tabular-nums text-foreground">{entry.value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <TabsNav
        label="Liste filtresi"
        items={TAB_ORDER.map((tab) => ({
          href: libraryHref({ filter: tab, query, sort }),
          label: counts ? `${TAB_LABELS[tab]} · ${counts[tab]}` : TAB_LABELS[tab],
          active: tab === filter,
        }))}
      />

      {/* Arama ve sıralama mobilde üst çubuğun altına sabitlenir: uzun ızgarada
          kullanıcı yukarı dönmeden süzgeci değiştirebilir. */}
      <div className="sticky top-[calc(var(--header-h)+0.25rem)] z-20 -mx-2 flex flex-col gap-2 rounded-xl bg-bg/92 px-2 py-2 backdrop-blur-md sm:static sm:z-auto sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
        <form
          method="get"
          action="/listelerim"
          role="search"
          className="flex min-w-0 gap-2 sm:max-w-md sm:flex-1"
        >
          {filter !== "all" ? <input type="hidden" name="durum" value={filter} /> : null}
          {sort !== "updated" ? <input type="hidden" name="sirala" value={sort} /> : null}
          <input
            type="search"
            name="q"
            defaultValue={query}
            inputMode="search"
            autoComplete="off"
            aria-label="Kütüphanende ara"
            placeholder="Kütüphanende ara…"
            className="h-10 min-w-0 flex-1 rounded-card border border-border bg-muted px-3 text-base placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-card bg-primary px-3.5 text-sm font-semibold text-primary-foreground"
          >
            <Search className="size-4" aria-hidden="true" />
            Ara
          </button>
        </form>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto" aria-label="Sıralama">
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
        </div>
      </div>

      {!failed ? (
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="text-lg font-semibold tabular-nums text-foreground">
            {items.length >= LIST_LIMIT ? `${LIST_LIMIT}+` : items.length}
          </span>
          <span>
            {query ? `sonuç: “${query}”` : `${TAB_LABELS[filter]} anime`}
          </span>
          {watching > 0 ? <span className="text-xs">· {watching} tanesi izleniyor</span> : null}
          {query ? (
            <Link
              href={libraryHref({ filter, query: "", sort })}
              className="press inline-flex items-center gap-1 rounded-[0.375rem] border border-input px-2 py-0.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              Aramayı temizle
              <X className="size-3" aria-hidden="true" />
            </Link>
          ) : null}
        </p>
      ) : null}

      {failed ? (
        <Callout tone="danger">Listen şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : items.length === 0 ? (
        <EmptyState
          icon={query ? Search : BookOpen}
          title={
            query
              ? `“${query}” kütüphanende yok`
              : filter === "all"
                ? "Kütüphanen henüz boş"
                : `${TAB_LABELS[filter]} listende bir şey yok`
          }
          description={
            query
              ? "Başlığın bir bölümünü yazmayı dene ya da aramayı temizle."
              : "Bir animenin sayfasından izleme durumunu seçerek listene ekleyebilirsin."
          }
          action={
            query ? (
              <ButtonLink href={libraryHref({ filter, query: "", sort })} variant="secondary">
                Aramayı temizle
              </ButtonLink>
            ) : (
              <ButtonLink href="/anime">Animelere göz at</ButtonLink>
            )
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <AnimeCard anime={item} fluid progress={item.progress} />
              {item.status === "watching" ? (
                <p className="mt-1.5 inline-flex items-center gap-1 rounded-[0.375rem] bg-accent-soft px-1.5 py-0.5 text-[0.7rem] font-medium tabular-nums text-primary">
                  {item.episodesWatched}
                  {item.episodes ? ` / ${item.episodes}` : ""} bölüm
                </p>
              ) : null}
              {item.rating !== null ? (
                <p
                  className="mt-1.5 inline-flex items-center gap-0.5 text-[0.7rem] font-semibold tabular-nums text-muted-foreground"
                  aria-label={`Puanım: ${item.rating.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} / 5`}
                >
                  <Star className="size-3 fill-current text-primary" aria-hidden="true" />
                  {item.rating.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
