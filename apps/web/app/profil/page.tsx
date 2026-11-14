import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Compass,
  ListVideo,
  MessageSquare,
  MessagesSquare,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react";
import { LIST_VISIBILITY_LABELS, buildIdSlug, monthLabelTr, wrappedWindow, type ListVisibility } from "@serialanime/shared";
import { AccountCard } from "@/components/profile/AccountCard";
import { ProfileHero } from "@/components/profile/ProfileHero";
import { BadgeShelf } from "@/components/gamification/BadgeShelf";
import { LevelBar } from "@/components/gamification/LevelBar";
import { ButtonLink, EmptyState, Panel, SectionHeader } from "@/components/ui/kit";
import { SignedOutCard } from "@/components/ui/SignedOutCard";
import { RowListSkeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/viewer";
import { getRoleLabel } from "@/lib/auth/rbac";
import { listMyLists } from "@/lib/library/lists";
import { db, eq, schema } from "@serialanime/db";
import { getBalance, getEquippedItems } from "@/lib/engagement/gamification";
import { WrappedCountdown } from "@/components/wrapped/WrappedCountdown";
import { StartChecklist, type StartStep } from "@/components/onboarding/StartChecklist";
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
  { href: "/bildirimler", label: "Bildirimler", hint: "Beğeni, yanıt ve takipler", icon: Bell, requiresAuth: true },
  { href: "/mesajlar", label: "Mesajlar", hint: "Uçtan uca şifreli sohbetler", icon: MessageSquare, requiresAuth: true },
  { href: "/wrapped", label: "Wrapped", hint: "Geçen ayın özeti", icon: Sparkles, requiresAuth: true },
  { href: "/gorevler", label: "Görevler", hint: "XP kazan, rozet topla", icon: Trophy, requiresAuth: true },
  { href: "/davet", label: "Arkadaşını davet et", hint: "İkiniz de Sakura kazanın", icon: UserPlus, requiresAuth: true },
  { href: "/anime", label: "Anime kataloğu", hint: "Tüm seriler ve bölümler", icon: Compass, requiresAuth: false },
  { href: "/takvim", label: "Yayın takvimi", hint: "Bu haftanın bölümleri", icon: CalendarDays, requiresAuth: false },
  { href: "/topluluk", label: "Topluluk", hint: "Gönderiler ve tartışmalar", icon: MessagesSquare, requiresAuth: false },
] as const;

export default async function ProfilePage() {
  const user = await getSessionUser();
  const handle = user?.username ?? user?.id;

  const wrapped = wrappedWindow();

  const [equipped, profileRows, myLists, balance, roleLabel] = user
    ? await Promise.all([
        getEquippedItems(user.id).catch(() => ({})),
        db
          .select({ bio: schema.user.bio, email: schema.user.email })
          .from(schema.user)
          .where(eq(schema.user.id, user.id))
          .limit(1)
          .catch(() => []),
        listMyLists(user.id).catch(() => []),
        getBalance(user.id).catch(() => ({ credits: 0, totalXp: 0 })),
        getRoleLabel(user.id).catch(() => null),
      ])
    : [{}, [], [], { credits: 0, totalXp: 0 }, null];

  const bio = profileRows[0]?.bio ?? null;
  const startSteps: StartStep[] = [
    {
      title: "Bir avatar seç",
      description: "Hazır anime avatarlarından birini seç; profilin ve gönderilerin kişiselleşsin.",
      href: "/ayarlar?bolum=profil",
      done: Boolean(user?.image),
    },
    {
      title: "Durum cümlesi yaz",
      description: "Kısa bir cümleyle kendini tanıt; profilinde görünür.",
      href: "/ayarlar?bolum=profil",
      done: Boolean(bio),
    },
    {
      title: "İlk listeni oluştur",
      description: "İzlediklerini ve planladıklarını listelere ayır.",
      href: "/listelerim/listeler",
      done: myLists.length > 0,
    },
    {
      title: "İlk görevini tamamla",
      description: "Bir bölüm izle ya da gönderi paylaş; XP ve Sakura kazan.",
      href: "/gorevler",
      done: balance.totalXp > 0,
    },
  ];

  const profileStyle = styleFromEquipped(equipped);

  return (
    <div className="flex flex-col gap-4 py-4">
      {user ? (
        <ProfileHero
          name={user.name}
          handle={handle ?? user.id}
          image={user.image}
          bio={bio}
          style={profileStyle}
          roleLabel={roleLabel}
          isPrivate={user.isPrivate}
          stats={[
            { value: myLists.length, label: "liste" },
            { value: balance.totalXp.toLocaleString("tr-TR"), label: "XP" },
          ]}
        />
      ) : (
        <SignedOutCard
          icon={Sparkles}
          title="SerialAnime'ye katıl"
          description="İzlediklerini takip et, liste oluştur, rozet topla ve toplulukla tartış."
          bullets={[
            "Kaldığın bölümden devam et, izleme geçmişin cihazlar arasında eşitlenir.",
            "Görevleri tamamla, XP ve Sakura kazan; rozetlerini topla.",
            "Gönderi, yorum ve mesajlarla topluluğa katıl.",
          ]}
          next="/profil"
        />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {user ? <StartChecklist steps={startSteps} /> : null}

          {user ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Panel className="flex flex-col gap-3">
                <SectionHeader
                  title="Seviye"
                  eyebrow="İlerleme"
                  action={
                    <Link href="/gorevler" className="text-sm font-semibold text-accent hover:underline">
                      Görevler
                    </Link>
                  }
                />
                <LevelBar />
              </Panel>

              <Panel className="flex flex-col gap-3">
                <SectionHeader
                  title="Wrapped"
                  eyebrow={wrapped.isOpen ? monthLabelTr(wrapped.periodKey) : "Aylık özet"}
                  action={
                    wrapped.isOpen ? (
                      <Link href="/wrapped" className="text-sm font-semibold text-accent hover:underline">
                        Aç
                      </Link>
                    ) : undefined
                  }
                />
                {wrapped.isOpen ? (
                  <>
                    <p className="text-sm leading-relaxed text-muted">
                      Bu ayın özeti hazır: bölüm sayın, süren ve favori serilerin.
                    </p>
                    <ButtonLink href="/wrapped" size="sm" className="self-start">
                      Wrapped&apos;a bak
                    </ButtonLink>
                  </>
                ) : (
                  <WrappedCountdown periodKey={wrapped.periodKey} opensAt={wrapped.opensAt.toISOString()} />
                )}
              </Panel>
            </div>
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
          <div className="flex flex-col gap-2">
            <p className="eyebrow px-1">Hızlı erişim</p>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {(user ? SHORTCUTS : SHORTCUTS.filter((item) => !item.requiresAuth)).map((item) => (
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
