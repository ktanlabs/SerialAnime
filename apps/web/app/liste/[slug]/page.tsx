import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LIST_VISIBILITY_LABELS, parseTrailingId, type ListVisibility } from "@serialanime/shared";
import { ListDetail } from "@/components/lists/ListDetail";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";
import { canViewList, getListItems, getListRow, getUsername } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function loadList(slug: string) {
  const id = parseTrailingId(slug);
  if (id === null) return null;
  try {
    return await getListRow(id);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const list = await loadList(slug);
  if (!list || list.visibility !== "public") return { title: "Liste", robots: { index: false, follow: false } };
  return {
    title: list.name,
    description: list.description ?? `${list.name} — SerialAnime`,
    robots: { index: false, follow: false }, // kullanıcı içeriği: moderasyon (Faz 7) gelene kadar dizine girmez
  };
}

export default async function ListPage({ params }: PageProps) {
  const { slug } = await params;
  const list = await loadList(slug);
  if (!list) notFound();

  const user = await getSessionUser();
  if (!canViewList(list, user?.id ?? null)) notFound(); // özel listenin varlığı sızdırılmaz

  const [items, ownerUsername] = await Promise.all([
    getListItems(list.id, user?.viewer ?? null),
    list.userId === user?.id ? Promise.resolve(user?.username ?? null) : getUsername(list.userId),
  ]);
  const mine = list.userId === user?.id;

  return (
    <div className="flex flex-col gap-4 py-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">{list.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {ownerUsername ? `@${ownerUsername}` : "SerialAnime kullanıcısı"} · {items.length} anime ·{" "}
          {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
        </p>
      </div>

      {list.description ? <p className="whitespace-pre-line text-[0.95rem] leading-relaxed">{list.description}</p> : null}

      <ListDetail
        listId={list.id}
        editable={mine}
        initialItems={items.map((item) => ({ id: item.id, slug: item.slug, title: item.title, coverUrl: item.coverUrl, note: item.note }))}
      />

      {mine ? (
        <PhasePlaceholder
          title="Bu listeye anime ekle"
          description="Anime sayfalarındaki Listeye ekle düğmesini kullanabilirsin; buradan arayarak ekleme yakında."
          phase={3}
        />
      ) : null}
    </div>
  );
}
