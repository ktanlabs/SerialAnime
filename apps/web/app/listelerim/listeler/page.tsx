import type { Metadata } from "next";
import Link from "next/link";
import { Globe, ListVideo, Lock, Sparkles } from "lucide-react";
import { LISTS_PER_USER_MAX } from "@serialanime/shared";
import { ListSummaryCard } from "@/components/lists/ListSummaryCard";
import { NewListDialog } from "@/components/lists/NewListDialog";
import { ButtonLink, Callout, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { listMyLists, type ListSummary } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = { title: "Listelerim (özel)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const LIST_SORTS = ["guncel", "ad", "anime"] as const;
type ListSort = (typeof LIST_SORTS)[number];

const LIST_SORT_LABELS: Record<ListSort, string> = {
  guncel: "Son güncellenen",
  ad: "Ad (A–Z)",
  anime: "En çok anime",
};

const RAIL = "no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 sm:-mx-6 sm:px-6";

function isListSort(value: string | undefined): value is ListSort {
  return value !== undefined && (LIST_SORTS as readonly string[]).includes(value);
}

/** Sıralama sunucuda yapılır: bağlantı paylaşılabilir, geri tuşu beklendiği gibi çalışır. */
function sortLists(lists: ListSummary[], sort: ListSort): ListSummary[] {
  const sorted = [...lists];
  if (sort === "ad") {
    sorted.sort((a, b) => a.name.localeCompare(b.name, "tr"));
  } else if (sort === "anime") {
    sorted.sort((a, b) => b.itemCount - a.itemCount || a.name.localeCompare(b.name, "tr"));
  }
  return sorted;
}

function listHref(sort: ListSort): string {
  return sort === "guncel" ? "/listelerim/listeler" : `/listelerim/listeler?sirala=${sort}`;
}

interface PageProps {
  searchParams: Promise<{ sirala?: string }>;
}

export default async function MyCustomListsPage({ searchParams }: PageProps) {
  const { sirala } = await searchParams;
  const sort: ListSort = isListSort(sirala) ? sirala : "guncel";
  const user = await getSessionUser();

  if (!user) {
    return (
      <Page>
        <PageHeader eyebrow="Kütüphane" title="Özel listelerim" />
        <SignedOutCard
          icon={Lock}
          title="Özel listeler için giriş yap"
          description="Kendi başlıkların altında anime topla; istediğin listeyi herkese açık yap."
          bullets={[
            "Sınırsız başlıkta liste oluştur ve sırala.",
            "Listeleri herkese açık ya da yalnızca sana özel tut.",
            "Listelerin profilinde sergilensin.",
          ]}
          next="/listelerim/listeler"
        />
      </Page>
    );
  }

  let lists: ListSummary[] = [];
  let failed = false;
  try {
    // Kartlardaki afiş şeridi için ilk üç kapak; boş listelerde sorgu zaten boş döner.
    lists = await listMyLists(user.id, undefined, { covers: 3 });
  } catch {
    failed = true;
  }

  const ordered = sortLists(lists, sort);
  const publicCount = lists.filter((list) => list.visibility === "public").length;
  const animeTotal = lists.reduce((sum, list) => sum + list.itemCount, 0);
  const emptyCount = lists.filter((list) => list.itemCount === 0).length;
  const atLimit = lists.length >= LISTS_PER_USER_MAX;

  return (
    <Page className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Kütüphane"
        title="Özel listelerim"
        description="Kendi başlıkların altında anime topla; istersen herkese açık yap."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/listelerim" variant="secondary" size="sm">
              İzleme durumu
            </ButtonLink>
            <NewListDialog />
          </div>
        }
      />

      {/* Özet: liste sayısı, görünürlük dağılımı ve toplanan anime tek panelde. */}
      {!failed && lists.length > 0 ? (
        <section aria-label="Liste özeti" className="glass-card flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5 sm:px-5">
          <p className="flex items-baseline gap-1.5">
            <span className="display-title text-[1.9rem] tabular-nums">{lists.length}</span>
            <span className="text-xs font-medium text-muted-foreground">liste</span>
          </p>
          <p className="flex items-baseline gap-1.5">
            <Globe className="size-3.5 self-center text-muted-foreground" aria-hidden="true" />
            <span className="text-base font-semibold tabular-nums">{publicCount}</span>
            <span className="text-xs font-medium text-muted-foreground">herkese açık</span>
          </p>
          <p className="flex items-baseline gap-1.5">
            <ListVideo className="size-3.5 self-center text-muted-foreground" aria-hidden="true" />
            <span className="text-base font-semibold tabular-nums">{animeTotal}</span>
            <span className="text-xs font-medium text-muted-foreground">anime</span>
          </p>
          {emptyCount > 0 ? (
            <p className="ml-auto text-xs font-medium text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{emptyCount}</span> boş liste
            </p>
          ) : null}
        </section>
      ) : null}

      {!failed && lists.length > 0 ? (
        <div className="flex flex-col gap-2 border-b border-foreground/8 pb-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <nav aria-label="Listeleri sırala" className={cn(RAIL, "items-center sm:mx-0 sm:px-0")}>
            <span
              aria-hidden="true"
              className="shrink-0 pr-1 text-[0.6875rem] font-bold uppercase tracking-[0.09em] text-muted-foreground"
            >
              Sırala
            </span>
            {LIST_SORTS.map((option) => {
              const active = option === sort;
              return (
                <Link
                  key={option}
                  href={listHref(option)}
                  aria-current={active ? "page" : undefined}
                  className="chip"
                >
                  {LIST_SORT_LABELS[option]}
                </Link>
              );
            })}
          </nav>

          <p role="status" className="text-[0.8125rem] text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">{ordered.length}</span> liste
            {atLimit ? " · sınıra ulaştın" : ""}
          </p>
        </div>
      ) : null}

      {atLimit ? (
        <Callout tone="info" icon={Sparkles}>
          Liste sınırına ulaştın ({LISTS_PER_USER_MAX} liste). Yeni liste için önce bir listeyi sil.
        </Callout>
      ) : null}

      {failed ? (
        <ErrorState
          title="Listelerin okunamadı"
          description="Sunucuya ulaşılamadı ya da liste sorgusu yarıda kaldı. Tekrar denemek sayfayı yeniden yükler; yazdığın bir şey kaybolmaz."
          action={
            <ButtonLink href="/listelerim" variant="secondary" size="sm">
              İzleme durumuna dön
            </ButtonLink>
          }
        />
      ) : ordered.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Henüz özel listen yok"
          description="Bir başlık vererek ilk listeni oluştur. Kapaklı liste kartı burada görünür; anime eklemek için listeyi açman yeterli."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <NewListDialog />
              <ButtonLink href="/anime" variant="secondary" size="sm">
                Animelere göz at
              </ButtonLink>
            </div>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((list) => (
            <li key={list.id} className="min-w-0">
              <ListSummaryCard list={list} />
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
