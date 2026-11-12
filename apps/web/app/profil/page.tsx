import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, ChevronRight, ExternalLink, ListVideo, MessageSquare, Palette, Sparkles, Trophy, UserPlus } from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug, getMarketItem, type ListVisibility } from "@serialanime/shared";
import { AccountCard } from "@/components/profile/AccountCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { BadgeShelf } from "@/components/gamification/BadgeShelf";
import { LevelBar } from "@/components/gamification/LevelBar";
import { ButtonLink, EmptyState, Panel, SectionHeader } from "@/components/ui/kit";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/viewer";
import { listMyLists } from "@/lib/library/lists";
import { db, eq, schema } from "@serialanime/db";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { styleFromEquipped } from "@/lib/profile/styles";

export const metadata: Metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

/** Listeler ayrı akar: kullanıcı başlığı ve kartları beklemeden görür. */
async function MyLists({ userId }: { userId: string }) {
  const lists = await listMyLists(userId).catch(() => null);

  if (lists === null) {
    return <p className="text-sm text-muted">Listeler şu an yüklenemiyor.</p>;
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
  { href: "/gorevler", label: "Görevler", hint: "XP ve Sakura kazan", icon: Trophy },
  { href: "/market", label: "Market", hint: "Çerçeve, kapak, isim efekti", icon: Palette },
  { href: "/davet", label: "Arkadaşını davet et", hint: "İkiniz de Sakura kazanın", icon: UserPlus },
] as const;

const SLOT_LABELS: Record<string, string> = {
  avatar_frame: "Çerçeve",
  profile_gradient: "Kapak",
  name_effect: "İsim efekti",
};

export default async function ProfilePage() {
  const user = await getSessionUser();
  const handle = user?.username ?? user?.id;

  const [equipped, profileRows] = user
    ? await Promise.all([
        getEquippedItems(user.id).catch(() => ({})),
        db
          .select({ bio: schema.user.bio, email: schema.user.email })
          .from(schema.user)
          .where(eq(schema.user.id, user.id))
          .limit(1)
          .catch(() => []),
      ])
    : [{}, []];

  const profileStyle = styleFromEquipped(equipped);
  const showcase = Object.entries(equipped)
    .map(([kind, itemId]) => ({ kind, item: getMarketItem(itemId) }))
    .filter((entry) => entry.item !== null);

  return (
    <div className="flex flex-col gap-4 py-5">
      {user ? (
        <ProfileHero
          name={user.name}
          handle={handle ?? user.id}
          image={user.image}
          bio={profileRows[0]?.bio ?? null}
          style={profileStyle}
          isPrivate={user.isPrivate}
        />
      ) : (
        <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent" aria-hidden="true">
            <Sparkles className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-bold tracking-tight">SerialAnime&apos;ye katıl</h1>
            <p className="mt-1 text-sm text-muted">
              Animeni takip et, listeler oluştur, rozet topla ve toplulukla tartış.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/kayit" size="sm">
              Hesap oluştur
            </ButtonLink>
            <ButtonLink href="/giris" size="sm" variant="secondary">
              Giriş yap
            </ButtonLink>
          </div>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {user ? (
            <Panel className="flex flex-col gap-3">
              <SectionHeader
                title="Seviye ve Sakura"
                eyebrow="İlerleme"
                action={
                  <Link href="/gorevler" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
                    Görevler
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </Link>
                }
              />
              <LevelBar />
            </Panel>
          ) : null}

          {user ? (
            <Panel className="flex flex-col gap-3">
              <SectionHeader title="Rozetler" eyebrow="Başarımlar" />
              <BadgeShelf />
            </Panel>
          ) : null}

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

        <aside className="flex min-w-0 flex-col gap-3" aria-label="Hesap ve kısayollar">
          {user ? (
            <Panel className="flex flex-col gap-3">
              <SectionHeader title="Vitrin" eyebrow="Görünüm" />
              {showcase.length === 0 ? (
                <p className="text-sm text-muted">
                  Henüz süs kuşanmadın.{" "}
                  <Link href="/market" className="font-semibold text-accent hover:underline">
                    Markete göz at
                  </Link>
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {showcase.map(({ kind, item }) => (
                    <li key={kind} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2/60 px-3 py-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                        {SLOT_LABELS[kind] ?? kind}
                      </span>
                      <span className="flex items-center gap-2 truncate text-sm font-semibold">
                        {kind === "profile_gradient" ? (
                          <span className="size-3.5 shrink-0 rounded-full" style={{ background: item!.value }} aria-hidden="true" />
                        ) : null}
                        {item!.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href="/ayarlar?bolum=profil"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line text-sm font-semibold text-muted transition-colors hover:border-accent/40 hover:text-accent"
              >
                Vitrini düzenle
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            </Panel>
          ) : null}

          <div className="flex flex-col gap-2">
            <p className="eyebrow px-1">Hızlı erişim</p>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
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
                      <span className="block truncate text-sm font-semibold">{item.label}</span>
                      <span className="block truncate text-xs text-muted">{item.hint}</span>
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {user ? (
            <Panel className="flex flex-col gap-3">
              <SectionHeader title="Hesap" eyebrow="Oturum" />
              <AccountCard email={profileRows[0]?.email ?? ""} />
            </Panel>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
