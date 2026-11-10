import type { Metadata } from "next";
import Link from "next/link";
import { ListVideo, Lock, ArrowUpRight } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug } from "@serialanime/shared";
import { ButtonLink, EmptyState, PageHeader, Panel } from "@/components/ui/kit";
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
        <EmptyState
          icon={Lock}
          title="Listelerini görmek için giriş yap"
          action={<ButtonLink href="/giris">Giriş yap</ButtonLink>}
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

  return (
    <div className="flex flex-col gap-5 py-5">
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

      {failed ? (
        <p role="status" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted">
          Listelerin şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : lists.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Henüz özel listen yok"
          description="Bir animenin sayfasındaki “Listeye ekle” düğmesiyle ilk listeni oluşturabilirsin."
          action={<ButtonLink href="/anime">Animelere göz at</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {lists.map((list) => (
            <li key={list.id}>
              <Panel className="p-0 transition-colors hover:border-line-strong">
                <Link
                  href={`/liste/${buildIdSlug(list.name, list.id)}`}
                  className="flex items-center gap-3 rounded-[var(--radius-card)] p-4"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                    <ListVideo className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{list.name}</span>
                    <span className="block text-sm text-muted">
                      {list.itemCount} anime · {LIST_VISIBILITY_LABELS[list.visibility]}
                    </span>
                  </span>
                  {list.visibility === "private" ? (
                    <Lock className="size-4 shrink-0 text-muted" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
                  )}
                </Link>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
