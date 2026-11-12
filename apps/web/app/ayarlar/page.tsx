import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { BellRing, Link2, LockKeyhole, Palette, Play, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { AdultContentSetting } from "@/components/settings/AdultContentSetting";
import { MalConnection } from "@/components/settings/MalConnection";
import { EmailChange } from "@/components/settings/EmailChange";
import { E2eeDevices } from "@/components/settings/E2eeDevices";
import { NotificationPreferences } from "@/components/settings/NotificationPreferences";
import { PasskeyManager } from "@/components/settings/PasskeyManager";
import { PasswordChange } from "@/components/settings/PasswordChange";
import { SessionManager } from "@/components/settings/SessionManager";
import { WrappedVisibilityToggle } from "@/components/settings/WrappedVisibilityToggle";
import { PlayerSettings } from "@/components/settings/PlayerSettings";
import { AvatarPicker } from "@/components/profile/AvatarPicker";
import { ProfileCustomizer } from "@/components/profile/ProfileCustomizer";
import { SettingsShell, type SettingsSectionMeta } from "@/components/settings/SettingsShell";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { PrivacyToggle } from "@/components/social/PrivacyToggle";
import { ButtonLink, Callout, PageHeader, Panel } from "@/components/ui/kit";
import { getMalLink } from "@/lib/integrations/mal-account";
import { getAccountSettings } from "@/lib/core/settings";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/core/notification-prefs";
import { listPendingFollowRequests } from "@/lib/community/social";
import { getSessionUser } from "@/lib/auth/viewer";
import { db, eq, schema } from "@serialanime/db";
import { getBalance, getEquippedItems, listOwnedItems } from "@/lib/engagement/gamification";
import { buildEquippables } from "@/lib/profile/styles";

export const metadata: Metadata = { title: "Ayarlar" };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ mal?: string }>;
}

const MAL_STATUS_MESSAGES: Record<string, { text: string; tone: "success" | "danger" }> = {
  baglandi: { text: "MyAnimeList hesabın bağlandı.", tone: "success" },
  hata: { text: "MyAnimeList bağlantısı başarısız oldu. Tekrar dene.", tone: "danger" },
  yapilandirilmadi: { text: "MyAnimeList bağlantısı şu an kullanılamıyor.", tone: "danger" },
};

const FALLBACK_SETTINGS = { ...DEFAULT_NOTIFICATION_PREFERENCES, wrappedPublic: false };

/** Ayar bölümü: simge, başlık, açıklama ve içerik tek kartta; başlık çizgiyle ayrılır. */
function Section({
  id,
  title,
  description,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Panel id={id} className="min-w-0 scroll-mt-32">
      <div className="flex items-start gap-2.5 border-b border-line pb-3 sm:gap-3 sm:pb-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent sm:size-9" aria-hidden="true">
          <Icon className="size-3.5 sm:size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-display text-base font-bold tracking-tight sm:text-lg">{title}</h2>
          {description ? <p className="mt-0.5 break-words text-[0.82rem] text-muted sm:text-sm">{description}</p> : null}
        </div>
      </div>
      <div className="mt-4">
        <ErrorBoundary title={`${title} bölümü yüklenemedi`}>{children}</ErrorBoundary>
      </div>
    </Panel>
  );
}

/** Bölüm içi alt başlık (hesap güvenliği gibi çok bloklu kartlarda). */
function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-[0.8rem] font-bold uppercase tracking-wider text-muted">{children}</h3>;
}

export default async function SettingsPage({ searchParams }: PageProps) {
  const { mal } = await searchParams;
  const user = await getSessionUser();

  const [pending, accountSettings, malLink] = user
    ? await Promise.all([
        user.isPrivate ? listPendingFollowRequests(user.id).catch(() => []) : Promise.resolve([]),
        getAccountSettings(user.id).catch(() => FALLBACK_SETTINGS),
        getMalLink(user.id).catch(() => null),
      ])
    : [[], FALLBACK_SETTINGS, null];

  const [equipped, ownedItems, balance, bioRow] = user
    ? await Promise.all([
        getEquippedItems(user.id).catch(() => ({})),
        listOwnedItems(user.id).catch(() => new Set<string>()),
        getBalance(user.id).catch(() => ({ credits: 0, totalXp: 0 })),
        db.select({ bio: schema.user.bio }).from(schema.user).where(eq(schema.user.id, user.id)).limit(1).catch(() => []),
      ])
    : [{}, new Set<string>(), { credits: 0 }, []];

  const equippables = buildEquippables(ownedItems, equipped);
  const currentBio = bioRow[0]?.bio ?? null;

  const malStatus = mal ? MAL_STATUS_MESSAGES[mal] : undefined;

  const nav: SettingsSectionMeta[] = [
    ...(user ? [{ id: "profil", label: "Profil", hint: "Avatar ve kimlik", icon: "user" as const }] : []),
    { id: "gorunum", label: "Görünüm", hint: "Tema ve yerleşim", icon: "palette" },
    { id: "oynatici", label: "Oynatıcı", hint: "Hız, sarma, intro", icon: "play" },
    ...(user ? [{ id: "bildirimler", label: "Bildirimler", hint: "Ne zaman haber verilsin", icon: "bell" as const }] : []),
    { id: "gizlilik", label: "Gizlilik", hint: "Profil ve hassas içerik", icon: "shield" },
    ...(user
      ? [
          { id: "wrapped", label: "Wrapped", hint: "Aylık özet görünürlüğü", icon: "sparkles" as const },
          { id: "guvenlik", label: "Güvenlik", hint: "E-posta, şifre, oturumlar", icon: "lock" as const },
          { id: "baglantilar", label: "Bağlantılar", hint: "MyAnimeList eşitleme", icon: "link" as const },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Ayarlar"
        description="Görünüm, bildirimler, gizlilik ve hesap güvenliği tek yerde."
        actions={
          user ? (
            <ButtonLink href="/profil" variant="secondary" size="sm">
              Profil
            </ButtonLink>
          ) : undefined
        }
      />

      {malStatus ? (
        <Callout tone={malStatus.tone} icon={Link2}>
          {malStatus.text}
        </Callout>
      ) : null}

      <SettingsShell sections={nav}>
          {user ? (
            <Section
              id="profil"
              icon={UserRound}
              title="Profil görünümü"
              description="Avatar, durum cümlesi ve marketten açtığın çerçeve, kapak ile isim efektleri."
            >
              <div className="flex flex-col gap-6">
                <AvatarPicker initialImage={user.image} />
                <div className="border-t border-line pt-5">
                  <SubHeading>Vitrin</SubHeading>
                  <ProfileCustomizer initialBio={currentBio} equippables={equippables} credits={balance.credits} />
                </div>
              </div>
            </Section>
          ) : null}

          <Section
            id="gorunum"
            icon={Palette}
            title="Görünüm"
            description="Tema, vurgu rengi ve yerleşim tercihlerin bu cihazda saklanır."
          >
            <AppearanceSettings />
          </Section>

          <Section
            id="oynatici"
            icon={Play}
            title="Oynatıcı"
            description="Varsayılan hız, sarma adımı ve intro davranışı."
          >
            <PlayerSettings />
          </Section>

          {user ? (
            <Section id="bildirimler" icon={BellRing} title="Bildirimler" description="Hangi bildirimleri görmek istediğini seç.">
              <NotificationPreferences initial={accountSettings} />
            </Section>
          ) : null}

          <Section
            id="gizlilik"
            icon={ShieldCheck}
            title="Gizlilik ve içerik"
            description={user ? "Kimlerin seni görebileceğini ve hassas içeriği yönet." : "Hassas içerik tercihini bu cihazda ayarla."}
          >
            <div className="flex flex-col gap-5">
              {user ? (
                <PrivacyToggle
                  initialIsPrivate={user.isPrivate}
                  initialPending={pending.map((p) => ({ requesterId: p.requesterId, username: p.username }))}
                />
              ) : null}
              <AdultContentSetting />
            </div>
          </Section>

          {user ? (
            <>
              <Section id="wrapped" icon={Sparkles} title="Wrapped" description="Aylık özetinin profilde görünmesini seç.">
                <WrappedVisibilityToggle initialPublic={accountSettings.wrappedPublic} />
              </Section>

              <Section
                id="guvenlik"
                icon={LockKeyhole}
                title="Hesap güvenliği"
                description="Giriş yöntemlerin, şifreli mesaj cihazların ve açık oturumların."
              >
                <div className="flex flex-col gap-5">
                  <div>
                    <SubHeading>E-posta</SubHeading>
                    <EmailChange />
                  </div>
                  <div>
                    <SubHeading>Şifre</SubHeading>
                    <PasswordChange />
                  </div>
                  <div>
                    <SubHeading>Geçiş anahtarları</SubHeading>
                    <PasskeyManager />
                  </div>
                  <div>
                    <SubHeading>Şifreli mesaj cihazları</SubHeading>
                    <E2eeDevices userId={user.id} />
                  </div>
                  <div>
                    <SubHeading>Oturumlar</SubHeading>
                    <SessionManager />
                  </div>
                </div>
              </Section>

              <Section
                id="baglantilar"
                icon={Link2}
                title="Bağlantılı hesaplar"
                description="MyAnimeList listeni SerialAnime ile eşitle."
              >
                <MalConnection initialLink={malLink} />
              </Section>
            </>
          ) : (
            <Section id="hesap" icon={UserRound} title="Hesap" description="Hesabını yönetmek için giriş yap.">
              <p className="text-sm text-muted">
                Bildirimler, gizlilik ve hesap güvenliği ayarları için giriş yapman gerekiyor.{" "}
                <Link href="/giris" className="font-semibold text-accent hover:underline">
                  Giriş yap
                </Link>
              </p>
            </Section>
          )}
      </SettingsShell>
    </div>
  );
}
