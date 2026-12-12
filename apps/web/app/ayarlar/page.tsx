import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BellRing,
  Download,
  Link2,
  LockKeyhole,
  Palette,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  UserRound,
} from "lucide-react";
import { AppearanceSettings } from "@/components/settings/AppearanceSettings";
import { AdultContentSetting } from "@/components/settings/AdultContentSetting";
import { MalConnection } from "@/components/settings/MalConnection";
import { EmailChange } from "@/components/settings/EmailChange";
import { NotificationPreferences } from "@/components/settings/NotificationPreferences";
import { PasskeyManager } from "@/components/settings/PasskeyManager";
import { PasswordChange } from "@/components/settings/PasswordChange";
import { SessionManager } from "@/components/settings/SessionManager";
import { AccountDangerZone } from "@/components/settings/AccountDangerZone";
import { WrappedVisibilityToggle } from "@/components/settings/WrappedVisibilityToggle";
import { PlayerSettings } from "@/components/settings/PlayerSettings";
import { SafeModeSetting } from "@/components/settings/SafeModeSetting";
import { AvatarPicker } from "@/components/profile/AvatarPicker";
import { ProfileBasics } from "@/components/profile/ProfileBasics";
import { ShowcaseSettings } from "@/components/settings/ShowcaseSettings";
import { DataExport } from "@/components/settings/DataExport";
import { DevicePairing } from "@/components/settings/DevicePairing";
import { E2eeDevices } from "@/components/settings/E2eeDevices";
import { SettingsNav, type SettingsSectionMeta } from "@/components/settings/SettingsNav";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { PrivacyToggle } from "@/components/social/PrivacyToggle";
import { ButtonLink, Callout, Panel } from "@/components/ui/kit";
import { getMalLink } from "@/lib/integrations/mal-account";
import { getAccountSettings } from "@/lib/core/settings";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/core/notification-prefs";
import { listPendingFollowRequests } from "@/lib/community/social";
import { getSessionUser } from "@/lib/auth/viewer";
import { db, eq, schema } from "@serialanime/db";
import { getEquippedItems } from "@/lib/engagement/gamification";
import { BANNER_EQUIP_KIND } from "@/lib/profile/banners";
import { cn } from "@/lib/core/cn";

export const metadata: Metadata = { title: "Ayarlar" };
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ mal?: string; bolum?: string }>;
}

const MAL_STATUS_MESSAGES: Record<string, { text: string; tone: "success" | "danger" }> = {
  baglandi: { text: "MyAnimeList hesabın bağlandı.", tone: "success" },
  hata: { text: "MyAnimeList bağlantısı başarısız oldu. Tekrar dene.", tone: "danger" },
  yapilandirilmadi: { text: "MyAnimeList bağlantısı şu an kullanılamıyor.", tone: "danger" },
};

const FALLBACK_SETTINGS = { ...DEFAULT_NOTIFICATION_PREFERENCES, wrappedPublic: false };

/**
 * Ayar bölümü kabuğu: başlık şeridi (simge, başlık, açıklama) + içerik.
 * Her bölüm kendi hata sınırındadır; biri çökerse diğerleri açılmaya devam eder.
 */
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
    <Panel id={id} padded={false} className="min-w-0 scroll-mt-24 overflow-hidden">
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3.5">
        <span
          className="grid size-8 shrink-0 place-items-center rounded-control bg-primary/10 text-primary"
          aria-hidden="true"
        >
          <Icon className="size-4" />
        </span>
        <h2 className="min-w-0 break-words text-[1rem] font-semibold">{title}</h2>
        {description ? <span className="sr-only">{description}</span> : null}
      </div>
      <div className="px-4 py-4 sm:px-5 sm:py-5">
        <ErrorBoundary title={`${title} bölümü yüklenemedi`}>{children}</ErrorBoundary>
      </div>
    </Panel>
  );
}

/** Bölüm içi alt başlık (güvenlik gibi çok bloklu kartlarda). */
function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-2.5 text-sm font-semibold text-foreground">{children}</h3>;
}

export default async function SettingsPage({ searchParams }: PageProps) {
  const { mal, bolum } = await searchParams;
  const user = await getSessionUser();

  const [pending, accountSettings, malLink] = user
    ? await Promise.all([
        user.isPrivate ? listPendingFollowRequests(user.id).catch(() => []) : Promise.resolve([]),
        getAccountSettings(user.id).catch(() => FALLBACK_SETTINGS),
        getMalLink(user.id).catch(() => null),
      ])
    : [[], FALLBACK_SETTINGS, null];

  const [equipped, bioRow]: [Record<string, string>, { bio: string | null }[]] = user
    ? await Promise.all([
        getEquippedItems(user.id).catch(() => ({})),
        db
          .select({ bio: schema.user.bio })
          .from(schema.user)
          .where(eq(schema.user.id, user.id))
          .limit(1)
          .catch(() => []),
      ])
    : [{}, []];

  const currentBio = bioRow[0]?.bio ?? null;
  const bannerKey = equipped[BANNER_EQUIP_KIND] ?? "";
  const malStatus = mal ? MAL_STATUS_MESSAGES[mal] : undefined;

  const sections: SettingsSectionMeta[] = [
    ...(user
      ? [
          {
            id: "profil",
            label: "Profil",
            hint: "Avatar, banner ve durum",
            icon: "user" as const,
            group: "Hesap",
          },
          {
            id: "guvenlik",
            label: "Güvenlik",
            hint: "E-posta, şifre, oturumlar",
            icon: "lock" as const,
            group: "Hesap",
          },
          {
            id: "baglantilar",
            label: "Bağlantılar",
            hint: "MyAnimeList eşitlemesi",
            icon: "link" as const,
            group: "Hesap",
          },
          {
            id: "cihazlar",
            label: "Cihazlar",
            hint: "TV eşleştirme, şifreli cihazlar",
            icon: "device" as const,
            group: "Hesap",
          },
        ]
      : [
          {
            id: "hesap",
            label: "Hesap",
            hint: "Giriş ve senkronizasyon",
            icon: "user" as const,
            group: "Hesap",
          },
        ]),
    {
      id: "gorunum",
      label: "Görünüm",
      hint: "Tema",
      icon: "palette",
      group: "Deneyim",
    },
    {
      id: "oynatici",
      label: "Oynatıcı",
      hint: "Hız, sarma, intro",
      icon: "play",
      group: "Deneyim",
    },
    ...(user
      ? [
          {
            id: "bildirimler",
            label: "Bildirimler",
            hint: "Ne zaman haber verilsin",
            icon: "bell" as const,
            group: "Deneyim",
          },
        ]
      : []),
    {
      id: "gizlilik",
      label: "Gizlilik ve içerik",
      hint: "Profil görünürlüğü, hassas içerik",
      icon: "shield",
      group: "Gizlilik ve veri",
    },
    ...(user
      ? [
          {
            id: "wrapped",
            label: "Wrapped",
            hint: "Aylık özet görünürlüğü",
            icon: "sparkles" as const,
            group: "Gizlilik ve veri",
          },
          {
            id: "veri",
            label: "Veri",
            hint: "Hesap verini indir",
            icon: "download" as const,
            group: "Gizlilik ve veri",
          },
        ]
      : []),
  ];

  const requested = sections.some((section) => section.id === bolum) ? bolum : undefined;
  const activeId = requested ?? sections[0]!.id;

  const content = (() => {
    if (activeId === "profil" && user) {
      return (
        <Section
          id="profil"
          icon={UserRound}
          title="Profil görünümü"
          description="Avatarını ve bannerını seç, kısa bir durum cümlesi yaz, vitrinini düzenle."
        >
          <div className="flex flex-col gap-8">
            <details className="group/avatar rounded-control border bg-secondary">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-muted">
                  {user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- sabit boyutlu önizleme
                    <img src={user.image} alt="" className="size-full object-cover" />
                  ) : (
                    <span className="grid size-full place-items-center text-xs font-bold text-muted-foreground">
                      PP
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Profil fotoğrafı</span>
                  <span className="block text-xs text-muted-foreground">
                    Hazır avatarlardan birini seç · değiştirmek için aç
                  </span>
                </span>
                <span className="rounded-md bg-background/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground group-open/avatar:hidden">
                  Değiştir
                </span>
              </summary>
              <div className="border-t border-border/60 p-4">
                <AvatarPicker initialImage={user.image} />
              </div>
            </details>
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Banner ve durum</SubHeading>
              <ProfileBasics initialBio={currentBio} bannerKey={bannerKey} />
            </div>
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Vitrin</SubHeading>
              <ShowcaseSettings />
            </div>
          </div>
        </Section>
      );
    }

    if (activeId === "gorunum") {
      return (
        <Section
          id="gorunum"
          icon={Palette}
          title="Görünüm"
          description="Tema seçimi bu cihazda saklanır."
        >
          <AppearanceSettings />
        </Section>
      );
    }

    if (activeId === "oynatici") {
      return (
        <Section
          id="oynatici"
          icon={Play}
          title="Oynatıcı"
          description="Varsayılan hız, sarma adımı, intro ve bölüm sonu davranışı."
        >
          <PlayerSettings signedIn={Boolean(user)} />
        </Section>
      );
    }

    if (activeId === "bildirimler" && user) {
      return (
        <Section
          id="bildirimler"
          icon={BellRing}
          title="Bildirimler"
          description="Hangi olaylarda bildirim almak istediğini seç."
        >
          <NotificationPreferences initial={accountSettings} />
        </Section>
      );
    }

    if (activeId === "gizlilik") {
      return (
        <Section
          id="gizlilik"
          icon={ShieldCheck}
          title="Gizlilik ve içerik"
          description={
            user
              ? "Kimlerin seni görebileceğini ve hassas içeriğin nasıl gösterileceğini yönet."
              : "Hassas içerik tercihini bu cihazda ayarla."
          }
        >
          <div className="flex flex-col gap-6">
            <SafeModeSetting />
            {user ? (
              <PrivacyToggle
                initialIsPrivate={user.isPrivate}
                initialPending={pending.map((item) => ({
                  requesterId: item.requesterId,
                  username: item.username,
                }))}
              />
            ) : null}
            <AdultContentSetting />
          </div>
        </Section>
      );
    }

    if (activeId === "wrapped" && user) {
      return (
        <Section
          id="wrapped"
          icon={Sparkles}
          title="Wrapped"
          description="Aylık özetinin profilde görünmesini seç."
        >
          <WrappedVisibilityToggle initialPublic={accountSettings.wrappedPublic} />
        </Section>
      );
    }

    if (activeId === "guvenlik" && user) {
      return (
        <Section
          id="guvenlik"
          icon={LockKeyhole}
          title="Hesap güvenliği"
          description="Giriş yöntemlerin, açık oturumların ve hesap güvenliğin."
        >
          <div className="flex flex-col gap-7">
            <div>
              <SubHeading>E-posta adresi</SubHeading>
              <EmailChange />
            </div>
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Şifre</SubHeading>
              <PasswordChange />
            </div>
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Geçiş anahtarları</SubHeading>
              <PasskeyManager />
            </div>
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Açık oturumlar</SubHeading>
              <SessionManager />
            </div>
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Hesap işlemleri</SubHeading>
              <AccountDangerZone frozen={user.frozen} />
            </div>
          </div>
        </Section>
      );
    }

    if (activeId === "cihazlar" && user) {
      return (
        <Section
          id="cihazlar"
          icon={Tv}
          title="Cihazlar"
          description="Televizyonunu hesabına bağla, şifreli mesajlaşma cihazlarını yönet."
        >
          <div className="flex flex-col gap-7">
            <DevicePairing />
            <div className="border-t border-border/60 pt-6">
              <SubHeading>Şifreli mesajlaşma cihazları</SubHeading>
              <E2eeDevices userId={user.id} />
            </div>
          </div>
        </Section>
      );
    }

    if (activeId === "veri" && user) {
      return (
        <Section
          id="veri"
          icon={Download}
          title="Verilerin"
          description="Hesabındaki verileri tek dosyada indir."
        >
          <DataExport />
        </Section>
      );
    }

    if (activeId === "baglantilar" && user) {
      return (
        <Section
          id="baglantilar"
          icon={Link2}
          title="Bağlantılı hesaplar"
          description="MyAnimeList listeni SerialAnime ile eşitle."
        >
          <MalConnection initialLink={malLink} />
        </Section>
      );
    }

    return (
      <Section
        id="hesap"
        icon={UserRound}
        title="Hesap"
        description="Hesabını yönetmek için giriş yap."
      >
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Profil, bildirim, gizlilik ve güvenlik ayarları hesabına bağlıdır. Giriş yaptıktan sonra
            bu sayfada göreceksin.
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/giris" size="sm">
              Giriş yap
            </ButtonLink>
            <ButtonLink href="/kayit" size="sm" variant="secondary">
              Hesap oluştur
            </ButtonLink>
          </div>
        </div>
      </Section>
    );
  })();

  return (
    <div className="page-frame mx-auto flex w-full max-w-5xl flex-col gap-4 py-4 sm:gap-6 sm:py-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="kicker">Hesap</p>
          <h1 className="mt-1 font-secondary text-[1.6rem] font-bold leading-tight tracking-[-0.035em] sm:text-[1.9rem]">
            Ayarlar
          </h1>
        </div>
        {user ? (
          <ButtonLink href="/profil" variant="secondary" size="sm">
            Profilim
          </ButtonLink>
        ) : null}
      </header>

      {malStatus ? (
        <Callout tone={malStatus.tone} icon={Link2}>
          {malStatus.text}
        </Callout>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        <aside className={cn("min-w-0 lg:block", requested ? "hidden" : "block")}>
          <div className="rounded-surface border border-border bg-card p-2 shadow-surface lg:sticky lg:top-[calc(var(--header-h)+1.25rem)]">
            <SettingsNav sections={sections} active={activeId} />
          </div>
        </aside>

        <div className={cn("min-w-0", requested ? "block" : "hidden lg:block")}>
          {requested ? (
            <Link
              href="/ayarlar"
              className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary lg:hidden"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Tüm ayarlar
            </Link>
          ) : null}
          {content}
        </div>
      </div>
    </div>
  );
}
