import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug } from "@serialanime/shared";
import { listMyLists } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Listelerim (özel)", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MyCustomListsPage() {
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-4 py-5">
        <h1 className="font-display text-3xl font-bold tracking-tight">Listelerim</h1>
        <p className="text-sm text-muted">
          Listelerini görmek için{" "}
          <Link href="/giris" className="font-semibold text-accent">
            giriş yap
          </Link>
          .
        </p>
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
    <div className="flex flex-col gap-4 py-5">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-tight">Özel listelerim</h1>
        <Link href="/listelerim" className="text-sm font-semibold text-accent">
          İzleme durumuna dön
        </Link>
      </div>

      {failed ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Listelerin şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : lists.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">
          Henüz özel listen yok. Bir animenin sayfasındaki listeye ekle düğmesiyle ilk listeni oluşturabilirsin.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lists.map((list) => (
            <li key={list.id}>
              <Link
                href={`/liste/${buildIdSlug(list.name, list.id)}`}
                className="flex items-center justify-between rounded-xl border border-line bg-surface p-4"
              >
                <span>
                  <span className="block font-semibold">{list.name}</span>
                  <span className="block text-sm text-muted">
                    {list.itemCount} anime · {LIST_VISIBILITY_LABELS[list.visibility]}
                  </span>
                </span>
                {list.visibility === "private" ? <Lock className="size-4 text-muted" aria-hidden="true" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
