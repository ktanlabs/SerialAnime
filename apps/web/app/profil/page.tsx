import type { Metadata } from "next";
import Link from "next/link";
import { LIST_VISIBILITY_LABELS, buildIdSlug, type ListVisibility } from "@serialanime/shared";
import { ProfileOverview } from "@/components/profile/ProfileOverview";
import { getSessionUser } from "@/lib/auth/viewer";
import { listMyLists } from "@/lib/library/lists";

export const metadata: Metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getSessionUser();
  const lists = user ? await listMyLists(user.id).catch(() => null) : null;

  return (
    <div className="flex flex-col gap-4 py-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-tight">Profil</h1>
        {user ? (
          <Link href={`/u/${user.username ?? user.id}`} className="text-sm font-semibold text-accent">
            Herkese açık profilim
          </Link>
        ) : null}
      </div>

      <ProfileOverview />

      {user ? (
        <section className="rounded-card border border-line bg-surface p-5" aria-label="Listelerim">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Listelerim</h2>
            <Link href="/listelerim/listeler" className="text-sm font-semibold text-accent">
              Tümü
            </Link>
          </div>
          {lists === null ? (
            <p className="mt-2 text-sm text-muted">Listeler şu an yüklenemiyor.</p>
          ) : lists.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              Henüz listen yok.{" "}
              <Link href="/listelerim/listeler" className="font-semibold text-accent">
                İlk listeni oluştur
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1">
              {lists.slice(0, 5).map((list) => (
                <li key={list.id}>
                  <Link
                    href={`/liste/${buildIdSlug(list.name, list.id)}`}
                    className="flex items-center justify-between gap-3 rounded-xl p-2 text-sm hover:bg-surface-2"
                  >
                    <span className="line-clamp-1 font-semibold">{list.name}</span>
                    <span className="shrink-0 text-muted">
                      {list.itemCount} anime · {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
