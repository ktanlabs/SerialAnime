import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Globe, ListVideo, Lock } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug } from "@serialanime/shared";
import { NewListDialog } from "@/components/lists/NewListDialog";
import { ButtonLink, Callout, EmptyState, Page, PageHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { listMyLists } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Listelerim (özel)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MyCustomListsPage() {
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

  let lists: Awaited<ReturnType<typeof listMyLists>> = [];
  let failed = false;
  try {
    lists = await listMyLists(user.id);
  } catch {
    failed = true;
  }

  const publicCount = lists.filter((list) => list.visibility === "public").length;
  const animeTotal = lists.reduce((sum, list) => sum + list.itemCount, 0);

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

      {!failed && lists.length > 0 ? (
        <section aria-label="Liste özeti" className="glass-card flex flex-wrap items-end gap-x-6 gap-y-2 px-4 py-3.5">
          <p className="flex items-baseline gap-1.5">
            <span className="display-title text-[1.9rem] tabular-nums">{lists.length}</span>
            <span className="text-xs font-medium text-muted-foreground">liste</span>
          </p>
          <p className="flex items-baseline gap-1.5">
            <span className="text-base font-semibold tabular-nums">{publicCount}</span>
            <span className="text-xs font-medium text-muted-foreground">herkese açık</span>
          </p>
          <p className="flex items-baseline gap-1.5">
            <span className="text-base font-semibold tabular-nums">{animeTotal}</span>
            <span className="text-xs font-medium text-muted-foreground">anime</span>
          </p>
        </section>
      ) : null}

      {failed ? (
        <Callout tone="danger">Listelerin şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : lists.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Henüz özel listen yok"
          description="Bir başlık vererek ilk listeni oluştur; animeleri listenin içinden ekleyebilirsin."
          action={<NewListDialog />}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {lists.map((list) => {
            const isPrivate = list.visibility === "private";
            return (
              <li key={list.id} className="min-w-0">
                <Link
                  href={`/liste/${buildIdSlug(list.name, list.id)}`}
                  className="press glass-card group flex h-full min-h-[8rem] flex-col gap-2 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/12 text-primary"
                      aria-hidden="true"
                    >
                      <ListVideo className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[1.02rem] font-semibold leading-snug">{list.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        {isPrivate ? (
                          <Lock className="size-3" aria-hidden="true" />
                        ) : (
                          <Globe className="size-3" aria-hidden="true" />
                        )}
                        {isPrivate ? "Yalnızca ben" : LIST_VISIBILITY_LABELS.public}
                      </p>
                    </div>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>

                  {list.description ? (
                    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{list.description}</p>
                  ) : null}

                  <p className="mt-auto inline-flex w-fit items-center rounded-full bg-foreground/8 px-2.5 py-0.5 text-[0.6875rem] font-semibold tabular-nums text-foreground/85">
                    {list.itemCount === 0 ? "Henüz anime yok" : `${list.itemCount} anime`}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
