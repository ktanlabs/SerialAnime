import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, ExternalLink, ListVideo } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug, type ListVisibility } from "@serialanime/shared";
import { ProfileOverview } from "@/components/profile/ProfileOverview";
import { ButtonLink, PageHeader, Panel, SectionHeader } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/viewer";
import { listMyLists } from "@/lib/library/lists";

export const metadata: Metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

/** Listeler ayrı akar: kullanıcı başlığı ve hesap kartını beklemeden görür. */
async function MyLists({ userId }: { userId: string }) {
  const lists = await listMyLists(userId).catch(() => null);

  if (lists === null) {
    return (
      <Panel className="text-sm text-muted">
        Listeler şu an yüklenemiyor.{" "}
        <Link href="/listelerim/listeler" className="font-semibold text-accent hover:underline">
          Listelerime git
        </Link>
      </Panel>
    );
  }

  if (lists.length === 0) {
    return (
      <Panel className="flex flex-col items-center gap-2 py-8 text-center">
        <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
          <ListVideo className="size-5" />
        </span>
        <p className="font-semibold">Henüz listen yok</p>
        <p className="max-w-sm text-sm text-muted">İzlediklerini ve planlarını listeleyerek başla; sonra buradan hızlıca aç.</p>
        <ButtonLink href="/listelerim/listeler" size="sm" className="mt-1">
          İlk listeni oluştur
        </ButtonLink>
      </Panel>
    );
  }

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm">
      {lists.slice(0, 5).map((list) => (
        <li key={list.id}>
          <Link
            href={`/liste/${buildIdSlug(list.name, list.id)}`}
            className="group flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-surface-2"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted" aria-hidden="true">
              <ListVideo className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{list.name}</span>
              <span className="block text-xs text-muted">
                {list.itemCount} anime · {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ProfilePage() {
  const user = await getSessionUser();
  const handle = user?.username ?? user?.id;

  return (
    <div className="flex flex-col gap-4 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Profil"
        description="Seviyen, rozetlerin ve listelerin."
        actions={
          handle ? (
            <ButtonLink href={`/u/${handle}`} variant="secondary" size="sm" icon={ExternalLink}>
              Herkese açık profilim
            </ButtonLink>
          ) : undefined
        }
      />

      <ProfileOverview />

      {user ? (
        <section aria-label="Listelerim" className="flex flex-col gap-3">
          <SectionHeader
            title="Listelerim"
            action={
              <Link href="/listelerim/listeler" className="text-sm font-semibold text-accent hover:underline">
                Tümü
              </Link>
            }
          />
          <Suspense fallback={<RowListSkeleton count={3} />}>
            <MyLists userId={user.id} />
          </Suspense>
        </section>
      ) : null}
    </div>
  );
}
