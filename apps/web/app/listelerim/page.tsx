import type { Metadata } from "next";
import { BookOpen, ListPlus } from "lucide-react";
import { LIBRARY_STATUS_LABELS } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ButtonLink, EmptyState, PageHeader, TabsNav } from "@/components/ui/kit";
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
      <div className="flex flex-col gap-5 py-5">
        <PageHeader eyebrow="Kütüphane" title="Listelerim" description="İzlediklerin, planların ve favorilerin." />
        <EmptyState
          icon={BookOpen}
          title="Listelerini görmek için giriş yap"
          description="İzleme durumun, beğendiklerin ve kaydettiklerin hesabında saklanır."
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
        />
      </div>
    );
  }

  let items: LibraryListItem[] = [];
  let failed = false;
  try {
    items = await listLibrary(user.id, user.viewer, filter);
  } catch {
    failed = true;
  }

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Kütüphane"
        title="Listelerim"
        description={`${items.length} anime · durumuna göre süz`}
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

      {failed ? (
        <p role="status" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted">
          Listen şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Burada henüz bir şey yok"
          description="Bir animenin sayfasından izleme durumunu seçerek listene ekleyebilirsin."
          action={<ButtonLink href="/anime">Animelere göz at</ButtonLink>}
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {items.map((item) => (
            <li key={item.id}>
              <AnimeCard anime={item} fluid />
              {item.status === "watching" ? (
                <p className="mt-1 text-xs text-muted">
                  {item.episodesWatched}
                  {item.episodes ? ` / ${item.episodes}` : ""} bölüm
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
