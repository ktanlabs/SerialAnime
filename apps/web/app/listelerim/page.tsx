import type { Metadata } from "next";
import { Bookmark, ListPlus, ListVideo, Search } from "lucide-react";
import { AnimeCard } from "@/components/anime/AnimeCard";
import { ListSummaryCard } from "@/components/lists/ListSummaryCard";
import { NewListDialog } from "@/components/lists/NewListDialog";
import { ButtonLink, EmptyState, Page, PageHeader, Section } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { listMyLists, type ListSummary } from "@/lib/library/lists";
import { listLibrary, type LibraryListItem } from "@/lib/library/library";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Listelerim", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Listelerim — tek sayfa.
 *
 * Varsayılan izleme durumları (bitirdim, planlıyorum…) YOKTUR. Kullanıcı yalnızca
 * kendi oluşturduğu listeleri görür. Tek hazır kolaylık "Daha Sonra İzle"dir.
 */
export default async function ListsPage() {
  const user = await getSessionUser();

  if (!user) {
    return (
      <Page>
        <PageHeader eyebrow="Kütüphane" title="Listelerim" description="Kendi listelerini oluştur, istediğinle paylaş." />
        <SignedOutCard
          icon={ListVideo}
          title="Listelerini görmek için giriş yap"
          description="Listeler hesabında saklanır; istediğini herkese açık yapabilirsin."
          bullets={[
            "Başlık vererek liste oluştur, anime ekle, sırala.",
            "Listeyi herkese açık ya da yalnızca sana özel tut.",
            "Beğendiklerini ve daha sonra izleyeceklerini tek yerde tut.",
          ]}
          next="/listelerim"
        />
      </Page>
    );
  }

  let lists: ListSummary[] = [];
  let saved: LibraryListItem[] = [];
  let failed = false;
  try {
    [lists, saved] = await Promise.all([
      listMyLists(user.id, undefined, { covers: 3 }),
      listLibrary(user.id, user.viewer, "saved", 20),
    ]);
  } catch {
    failed = true;
  }

  return (
    <Page className="gap-6 sm:gap-8">
      <PageHeader
        eyebrow="Kütüphane"
        title="Listelerim"
        description="Kendi listelerin ve daha sonra izleyeceklerin."
        actions={<NewListDialog />}
      />

      {failed ? (
        <ErrorState
          title="Listelerin okunamadı"
          description="Sunucuya ulaşılamadı. Sayfayı yeniden yüklemek yazdığın bir şeyi kaybettirmez."
          action={
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Animelere göz at
            </ButtonLink>
          }
        />
      ) : (
        <>
          <Section
            title="Daha Sonra İzle"
            action={
              saved.length > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  <Bookmark className="size-3.5" aria-hidden="true" />
                  {saved.length}
                </span>
              ) : null
            }
          >
            {saved.length === 0 ? (
              <p className="rounded-surface border border-dashed border-border bg-card/60 px-4 py-5 text-center text-sm text-muted-foreground">
                Henüz bir şey ayırmadın. Anime sayfasında <span className="font-semibold text-foreground">Listeye ekle</span>{" "}
                → <span className="font-semibold text-foreground">Daha Sonra İzle</span> seç.
              </p>
            ) : (
              <ul className="rail pb-1">
                {saved.map((item) => (
                  <li key={item.id} className="w-[7.5rem] shrink-0 sm:w-32">
                    <AnimeCard anime={item} fluid />
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Listelerin">
            {lists.length === 0 ? (
              <EmptyState
                icon={ListPlus}
                title="Henüz listen yok"
                description="Liste oluşturmadan liste görünmez. Bir ad ver, sonra anime ekle."
                action={
                  <ButtonLink href="/anime" variant="secondary" size="sm" icon={Search}>
                    Animelere göz at
                  </ButtonLink>
                }
              />
            ) : (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {lists.map((list) => (
                  <li key={list.id} className="min-w-0">
                    <ListSummaryCard list={list} />
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Bir listenin görünürlüğünü değiştirmek için listeyi aç ve “Liste ayarları”nı kullan.
          </p>
        </>
      )}
    </Page>
  );
}
