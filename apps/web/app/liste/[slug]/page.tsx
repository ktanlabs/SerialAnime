import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Globe, ListVideo, Lock, UserRound } from "lucide-react";
import { LIST_VISIBILITY_LABELS, parseTrailingId, type ListVisibility } from "@serialanime/shared";
import { EditListDialog } from "@/components/lists/EditListDialog";
import { ListDetail } from "@/components/lists/ListDetail";
import { ListShareButton } from "@/components/lists/ListShareButton";
import { Badge, Page, PageHeader } from "@/components/ui/kit";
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
    <Page width="wide" className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Liste"
        title={list.name}
        description={
          ownerUsername
            ? `@${ownerUsername} tarafından hazırlandı.`
            : "Serialanime kullanıcısı tarafından hazırlandı."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={mine ? "accent" : "neutral"}>
              {mine ? <ListVideo className="size-3" aria-hidden="true" /> : <UserRound className="size-3" aria-hidden="true" />}
              {mine ? "Senin listen" : "Topluluk listesi"}
            </Badge>
            <ListShareButton name={list.name} path={`/liste/${slug}`} private={isPrivate} />
            {mine ? (
              <EditListDialog
                listId={list.id}
                name={list.name}
                description={list.description}
                visibility={list.visibility as ListVisibility}
              />
            ) : null}
          </div>
        }
      />

      {list.description ? (
        <p className="max-w-[68ch] whitespace-pre-line text-[0.95rem] leading-relaxed text-muted-foreground">
          {list.description}
        </p>
      ) : null}

      <dl className="glass-card flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-sm">
        <div className="flex items-baseline gap-1.5">
          <dt className="text-muted-foreground">Anime</dt>
          <dd className="font-semibold tabular-nums">{items.length}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Görünürlük</dt>
          <dd className="flex items-center gap-1.5 text-muted-foreground">
            {isPrivate ? (
              <Lock className="size-3.5" aria-hidden="true" />
            ) : (
              <Globe className="size-3.5" aria-hidden="true" />
            )}
            {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
          </dd>
        </div>
        <div className="flex min-w-0 items-center gap-1.5">
          <dt className="text-muted-foreground">Sahibi</dt>
          <dd className="truncate font-medium">{ownerUsername ? `@${ownerUsername}` : "—"}</dd>
        </div>
      </dl>

      <ListDetail
        listId={list.id}
        name={list.name}
        description={list.description}
        path={`/liste/${slug}`}
        editable={mine}
        initialItems={items.map((item) => ({
          id: item.id,
          slug: item.slug,
          title: item.title,
          coverUrl: item.coverUrl,
          note: item.note,
        }))}
      />
    </Page>
  );
}
