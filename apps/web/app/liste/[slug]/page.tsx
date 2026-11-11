import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Globe, ListVideo, Lock, UserRound } from "lucide-react";
import { LIST_VISIBILITY_LABELS, parseTrailingId, type ListVisibility } from "@serialanime/shared";
import { ListDetail } from "@/components/lists/ListDetail";
import { Badge, PageHeader, Panel } from "@/components/ui/kit";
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
  const isPrivate = list.visibility === "private";

  return (
    <div className="flex flex-col gap-4 py-5">
      <PageHeader
        eyebrow="Liste"
        title={list.name}
        description={list.description ? undefined : `${ownerUsername ? `@${ownerUsername}` : "Serialanime kullanıcısı"} tarafından hazırlandı.`}
        actions={
          <Badge tone={mine ? "accent" : "neutral"}>
            {mine ? <ListVideo className="size-3" aria-hidden="true" /> : <UserRound className="size-3" aria-hidden="true" />}
            {mine ? "Senin listen" : "Topluluk listesi"}
          </Badge>
        }
      />

      <dl className="grid gap-2 sm:grid-cols-3 sm:gap-2.5">
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm sm:block sm:text-center">
          <dt className="text-xs text-muted">Anime</dt>
          <dd className="font-display text-xl font-bold tabular-nums sm:mt-0.5">{items.length}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm sm:block sm:text-center">
          <dt className="text-xs text-muted">Görünürlük</dt>
          <dd className="flex min-w-0 items-center gap-1.5 text-sm font-semibold sm:mt-1.5 sm:justify-center">
            {isPrivate ? <Lock className="size-3.5 shrink-0 text-muted" aria-hidden="true" /> : <Globe className="size-3.5 shrink-0 text-accent" aria-hidden="true" />}
            {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm sm:block sm:text-center">
          <dt className="text-xs text-muted">Sahibi</dt>
          <dd className="min-w-0 truncate text-sm font-semibold sm:mt-1.5">{ownerUsername ? `@${ownerUsername}` : "—"}</dd>
        </div>
      </dl>

      {list.description ? (
        <Panel tone="sunken" className="text-[0.95rem] leading-relaxed">
          <p className="whitespace-pre-line">{list.description}</p>
        </Panel>
      ) : null}

      <ListDetail
        listId={list.id}
        editable={mine}
        initialItems={items.map((item) => ({
          id: item.id,
          slug: item.slug,
          title: item.title,
          coverUrl: item.coverUrl,
          note: item.note,
        }))}
      />
    </div>
  );
}
