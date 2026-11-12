import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, ChevronRight, ExternalLink, ListVideo, MessageSquare, Sparkles, Trophy, UserPlus } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug, type ListVisibility } from "@serialanime/shared";
import { ProfileOverview } from "@/components/profile/ProfileOverview";
import { ProfileShowcase } from "@/components/profile/ProfileShowcase";
import { ButtonLink, EmptyState, PageHeader, Panel, SectionHeader } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/viewer";
import { db, eq, schema } from "@serialanime/db";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";
import { listMyLists } from "@/lib/library/lists";

export const metadata: Metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

/** Listeler ayrı akar: kullanıcı başlığı ve hesap kartını beklemeden görür. */
async function MyLists({ userId }: { userId: string }) {
  const lists = await listMyLists(userId).catch(() => null);

  if (lists === null) {
    return <Panel className="text-sm text-muted">Listeler şu an yüklenemiyor.</Panel>;
  }

  if (lists.length === 0) {
    return (
      <EmptyState
        icon={ListVideo}
        title="Henüz listen yok"
        description="İzlediklerini ve planlarını listeleyerek başla; sonra buradan hızlıca aç."
        action={
          <ButtonLink href="/listelerim/listeler" size="sm">
            İlk listeni oluştur
          </ButtonLink>
        }
      />
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {lists.slice(0, 4).map((list) => (
        <li key={list.id}>
          <Link
            href={`/liste/${buildIdSlug(list.name, list.id)}`}
            className="group flex h-full items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3.5 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-soft/30"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true">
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

const SHORTCUTS = [
  { href: "/bildirimler", label: "Bildirimler", hint: "Beğeni, yanıt ve takipler", icon: Bell },
  { href: "/mesajlar", label: "Mesajlar", hint: "Uçtan uca şifreli sohbetler", icon: MessageSquare },
  { href: "/wrapped", label: "Wrapped", hint: "Geçen ayın özeti", icon: Sparkles },
  { href: "/gorevler", label: "Görevler", hint: "XP ve kredi kazan", icon: Trophy },
  { href: "/davet", label: "Arkadaşını davet et", hint: "İkiniz de kredi kazanın", icon: UserPlus },
] as const;

export default async function ProfilePage() {
  const user = await getSessionUser();
  const handle = user?.username ?? user?.id;

  const [equipped, bioRows] = user
    ? await Promise.all([
        getEquippedItems(user.id).catch(() => ({})),
        db.select({ bio: schema.user.bio }).from(schema.user).where(eq(schema.user.id, user.id)).limit(1).catch(() => []),
      ])
    : [{}, []];

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Profil"
        description="Seviyen, rozetlerin, listelerin ve hesap kısayolların."
        actions={
          handle ? (
            <ButtonLink href={`/u/${handle}`} variant="secondary" size="sm" icon={ExternalLink}>
              Herkese açık profilim
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {user ? (
            <ProfileShowcase
              name={user.name}
              handle={handle ?? user.id}
              image={user.image}
              bio={bioRows[0]?.bio ?? null}
              style={styleFromEquipped(equipped)}
            />
          ) : null}

          <ProfileOverview />

          {user ? (
            <section aria-label="Listelerim" className="flex flex-col gap-3">
              <SectionHeader
                title="Listelerim"
                eyebrow="Kütüphane"
                action={
                  <Link href="/listelerim" className="text-sm font-semibold text-accent hover:underline">
                    Tümü
                  </Link>
                }
              />
              <Suspense fallback={<RowListSkeleton count={2} />}>
                <MyLists userId={user.id} />
              </Suspense>
            </section>
          ) : null}
        </div>

        <aside className="flex flex-col gap-2" aria-label="Hızlı erişim">
          <p className="eyebrow px-1">Hızlı erişim</p>
          <ul className="flex flex-col gap-2">
            {SHORTCUTS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3 shadow-sm transition-colors hover:border-accent/40 hover:bg-accent-soft/30"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-accent" aria-hidden="true">
                    <item.icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item.label}</span>
                    <span className="block text-xs text-muted">{item.hint}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
