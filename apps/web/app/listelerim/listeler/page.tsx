import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ListVideo, Lock } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug } from "@serialanime/shared";
import { Badge, ButtonLink, Callout, EmptyState, PageHeader, Panel } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { listMyLists } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Listelerim (özel)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MyCustomListsPage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-5 py-5">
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
      </div>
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

  return (
    <div className="flex flex-col gap-4 py-5">
      <PageHeader
        eyebrow="Kütüphane"
        title="Özel listelerim"
        description="Kendi başlıkların altında anime topla; istersen herkese açık yap."
        actions={
          <ButtonLink href="/listelerim" variant="secondary" size="sm">
            İzleme durumuna dön
          </ButtonLink>
        }
      />

      {!failed && lists.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          <span className="font-display text-lg font-bold text-fg">{lists.length}</span> liste · {publicCount} herkese
          açık
        </p>
      ) : null}

      {failed ? (
        <Callout tone="danger">Listelerin şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : lists.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Henüz özel listen yok"
          description="Bir animenin sayfasındaki “Listeye ekle” düğmesiyle ilk listeni oluşturabilirsin."
          action={<ButtonLink href="/anime">Animelere göz at</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id}>
              <Panel padded={false} className="h-full transition-colors hover:border-accent/40">
                <Link
                  href={`/liste/${buildIdSlug(list.name, list.id)}`}
                  className="group flex h-full items-center gap-3 rounded-[var(--radius-card)] p-4"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true">
                    <ListVideo className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold group-hover:text-accent">{list.name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge>{list.itemCount} anime</Badge>
                      <Badge tone={list.visibility === "private" ? "neutral" : "accent"}>
                        {list.visibility === "private" ? <Lock className="size-3" aria-hidden="true" /> : null}
                        {LIST_VISIBILITY_LABELS[list.visibility]}
                      </Badge>
                    </span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:text-accent" aria-hidden="true" />
                </Link>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
