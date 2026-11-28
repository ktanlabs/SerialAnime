import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { CalendarClock, Globe, ListVideo, Lock, UserRound, type LucideIcon } from "lucide-react";
import { LIST_VISIBILITY_LABELS, parseTrailingId, type ListVisibility } from "@serialanime/shared";
import { EditListDialog } from "@/components/lists/EditListDialog";
import { ListDetail } from "@/components/lists/ListDetail";
import { ListShareButton } from "@/components/lists/ListShareButton";
import { updatedLabel } from "@/components/lists/ListSummaryCard";
import { Badge, ButtonLink, Page, PageHeader } from "@/components/ui/kit";
import { ErrorState } from "@/components/ui/ErrorState";
import { canViewList, getListItems, getListRow, getUsername } from "@/lib/library/lists";
import { getSessionUser } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

/** Başlık şeridinde gösterilen afiş sayısı: satırlardaki afişlerin küçük bir önizlemesi. */
const STRIP_COVERS = 6;

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Listeyi okur ve "yok" ile "okunamadı"yı ayırır.
 *
 * Önceden her hata 404'e dönüşüyordu: veritabanı düştüğünde kullanıcıya liste
 * silinmiş gibi görünüyordu. Artık okuma hatası ayrı bir durum olarak döner ve
 * sayfa "yeniden dene" sunar.
 */
async function loadList(slug: string) {
  const id = parseTrailingId(slug);
  if (id === null) return { list: null, failed: false as const };
  try {
    return { list: await getListRow(id), failed: false as const };
  } catch (error) {
    console.error("[liste] liste okunamadı", id, error);
    return { list: null, failed: true as const };
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { list } = await loadList(slug);
  if (!list || list.visibility !== "public") return { title: "Liste", robots: { index: false, follow: false } };
  return {
    title: list.name,
    description: list.description ?? `${list.name} — SerialAnime`,
    robots: { index: false, follow: false }, // kullanıcı içeriği: moderasyon (Faz 7) gelene kadar dizine girmez
  };
}

/** Künye hücresi: etiket ve değer aynı ritimde, dört hücre tek bantta. */
function MetaCell({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="kicker flex items-center gap-1.5">
        <Icon className="size-3 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="truncate text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

export default async function ListPage({ params }: PageProps) {
  const { slug } = await params;
  const { list, failed } = await loadList(slug);

  if (failed) {
    return (
      <Page width="wide" className="gap-5 sm:gap-6">
        <PageHeader
          eyebrow="Liste"
          title="Liste açılamadı"
          description="Adres geçerli görünüyor ama listenin künyesi okunamadı."
        />
        <ErrorState
          title="Liste okunamadı"
          description="Sunucuya ulaşılamadı ya da liste sorgusu yarıda kaldı. Yeniden denemek bu sayfayı tazeler; adres korunur, yazdığın bir şey kaybolmaz."
          action={
            <ButtonLink href="/listelerim/listeler" variant="secondary" size="sm">
              Listelerime dön
            </ButtonLink>
          }
        />
      </Page>
    );
  }

  if (!list) notFound();

  const user = await getSessionUser();
  if (!canViewList(list, user?.id ?? null)) notFound(); // özel listenin varlığı sızdırılmaz

  const [items, ownerUsername] = await Promise.all([
    getListItems(list.id, user?.viewer ?? null).catch((error) => {
      console.error("[liste] öğeler okunamadı", list.id, error);
      return null;
    }),
    list.userId === user?.id
      ? Promise.resolve(user?.username ?? null)
      : getUsername(list.userId).catch(() => null),
  ]);
  const mine = list.userId === user?.id;
  const isPrivate = list.visibility === "private";
  const coverStrip = (items ?? []).slice(0, STRIP_COVERS);
  const updated = updatedLabel(list.updatedAt.toISOString());

  return (
    <Page width="wide" className="gap-5 sm:gap-6">
      {coverStrip.length > 0 ? (
        <div
          aria-hidden="true"
          className="relative h-24 overflow-hidden rounded-[var(--radius-card)] bg-foreground/6 ring-1 ring-foreground/8 sm:h-36"
        >
          <div className="flex h-full gap-px">
            {coverStrip.map((cover) => (
              <div
                key={cover.id}
                className="relative h-full flex-1 overflow-hidden bg-muted"
                style={cover.coverColor ? { backgroundColor: cover.coverColor } : undefined}
              >
                {cover.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- başlık şeridi: en fazla altı küçük afiş; next/image yerine hafif img
                  <img
                    src={cover.coverUrl}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover object-top opacity-85"
                  />
                ) : null}
              </div>
            ))}
          </div>
          {/* Şerit sayfaya erisin: başlık afişlerin üstünde değil, devamında durur. */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/25 to-transparent" />
        </div>
      ) : null}

      <PageHeader
        eyebrow="Liste"
        title={list.name}
        description={
          ownerUsername
            ? `@${ownerUsername} tarafından hazırlandı.`
            : "SerialAnime kullanıcısı tarafından hazırlandı."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {isPrivate ? <Lock className="size-3" aria-hidden="true" /> : <Globe className="size-3" aria-hidden="true" />}
              {LIST_VISIBILITY_LABELS[list.visibility as ListVisibility]}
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

      <dl className="glass-card grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-3.5 sm:grid-cols-4 sm:px-5">
        <MetaCell icon={ListVideo} label="Anime">
          <span className="text-base tabular-nums">{items ? items.length : "—"}</span>
        </MetaCell>
        <MetaCell icon={isPrivate ? Lock : Globe} label="Görünürlük">
          {isPrivate ? "Yalnızca sen" : LIST_VISIBILITY_LABELS.public}
        </MetaCell>
        <MetaCell icon={UserRound} label="Sahibi">
          {mine ? (
            <Link href="/profil" className="press hover:text-primary hover:underline">
              Sen
            </Link>
          ) : ownerUsername ? (
            <Link href={`/u/${ownerUsername}`} className="press hover:text-primary hover:underline">
              @{ownerUsername}
            </Link>
          ) : (
            "—"
          )}
        </MetaCell>
        <MetaCell icon={CalendarClock} label="Güncelleme">
          {updated || "—"}
        </MetaCell>
      </dl>

      {items === null ? (
        <ErrorState
          title="Liste içeriği okunamadı"
          description="Listenin künyesi geldi ama animeler yüklenemedi. Yeniden denemek yalnızca bu bölümü tazeler; liste ayarların yerinde kalır."
          action={
            <ButtonLink href="/anime" variant="secondary" size="sm">
              Kataloğa göz at
            </ButtonLink>
          }
        />
      ) : (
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
      )}
    </Page>
  );
}
