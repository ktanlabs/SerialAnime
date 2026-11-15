import type { Metadata } from "next";
import { BookOpen, ListPlus } from "lucide-react";
import { LIBRARY_STATUS_LABELS } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ButtonLink, Callout, EmptyState, Page, PageHeader, TabsNav } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { isLibraryFilter, listLibrary, type LibraryFilter, type LibraryListItem } from "@/lib/library/library";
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

interface PageProps {
  searchParams: Promise<{ durum?: string }>;
}

export default async function LibraryPage({ searchParams }: PageProps) {
  const { durum } = await searchParams;
  const filter: LibraryFilter = isLibraryFilter(durum) ? durum : "all";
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
  let failed = false;
  try {
    items = await listLibrary(user.id, user.viewer, filter);
  } catch {
    failed = true;
  }

  const watching = filter === "all" ? items.filter((item) => item.status === "watching").length : 0;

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

      <TabsNav
        label="Liste filtresi"
        items={TAB_ORDER.map((tab) => ({
          href: tab === "all" ? "/listelerim" : `/listelerim?durum=${tab}`,
          label: TAB_LABELS[tab],
          active: tab === filter,
        }))}
      />

      {!failed ? (
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="text-lg font-semibold tabular-nums text-foreground">{items.length}</span>
          <span>{TAB_LABELS[filter]} anime</span>
          {watching > 0 ? <span className="text-xs">· {watching} tanesi izleniyor</span> : null}
        </p>
      ) : null}

      {failed ? (
        <Callout tone="danger">Listen şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={filter === "all" ? "Kütüphanen henüz boş" : `${TAB_LABELS[filter]} listende bir şey yok`}
          description="Bir animenin sayfasından izleme durumunu seçerek listene ekleyebilirsin."
          action={<ButtonLink href="/anime">Animelere göz at</ButtonLink>}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {items.map((item) => (
            <li key={item.id} className="min-w-0">
              <AnimeCard anime={item} fluid />
              {item.status === "watching" ? (
                <p className="mt-1.5 inline-flex items-center gap-1 rounded-[0.375rem] bg-accent-soft px-1.5 py-0.5 text-[0.7rem] font-medium tabular-nums text-primary">
                  {item.episodesWatched}
                  {item.episodes ? ` / ${item.episodes}` : ""} bölüm
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
