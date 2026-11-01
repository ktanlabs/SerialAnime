import type { Metadata } from "next";
import Link from "next/link";
import { LIBRARY_STATUS_LABELS } from "@serialanime/shared";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { isLibraryFilter, listLibrary, type LibraryFilter, type LibraryListItem } from "@/lib/library/library";
import { cn } from "@/lib/core/cn";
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
      <div className="flex flex-col gap-4 py-5">
        <h1 className="font-display text-3xl font-bold tracking-tight">Listelerim</h1>
        <section className="rounded-card border border-line bg-surface p-5">
          <p className="text-sm text-muted">Listelerini görmek için giriş yapmalısın.</p>
          <Link
            href="/giris"
            className="mt-4 inline-flex h-12 items-center rounded-full bg-accent px-6 font-semibold text-accent-fg"
          >
            Giriş yap
          </Link>
        </section>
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
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Listelerim</h1>

      <nav aria-label="Liste filtresi" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {TAB_ORDER.map((tab) => (
          <Link
            key={tab}
            href={tab === "all" ? "/listelerim" : `/listelerim?durum=${tab}`}
            aria-current={tab === filter ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors",
              tab === filter ? "bg-accent text-accent-fg" : "bg-surface-2 text-fg",
            )}
          >
            {TAB_LABELS[tab]}
          </Link>
        ))}
      </nav>

      {failed ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Listen şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Burada henüz bir şey yok. Bir animenin sayfasından listene ekleyebilirsin.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-x-3 gap-y-5">
          {items.map((item) => (
            <li key={item.id}>
              <AnimeCard anime={item} />
              {item.status === "watching" ? (
                <p className="mt-1 w-32 text-xs text-muted sm:w-36">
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
