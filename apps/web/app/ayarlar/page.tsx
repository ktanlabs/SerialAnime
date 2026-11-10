import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { BellRing, Link2, LockKeyhole, Palette, ShieldCheck, Sparkles, UserRound } from "lucide-react";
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
import { PrivacyToggle } from "@/components/social/PrivacyToggle";
import { PageHeader, Panel } from "@/components/ui/kit";
import { getMalLink } from "@/lib/integrations/mal-account";
import { getAccountSettings } from "@/lib/core/settings";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/core/notification-prefs";
import { listPendingFollowRequests } from "@/lib/community/social";
import { getSessionUser } from "@/lib/auth/viewer";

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
    <Panel id={id} className="scroll-mt-32">
      <div className="flex items-start gap-3 border-b border-line pb-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
          {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
        </div>
      </div>
      <div className="mt-4">{children}</div>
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

  const malStatus = mal ? MAL_STATUS_MESSAGES[mal] : undefined;

  const nav = [
    { id: "gorunum", label: "Görünüm", icon: Palette },
    ...(user ? [{ id: "bildirimler", label: "Bildirimler", icon: BellRing }] : []),
    { id: "gizlilik", label: "Gizlilik", icon: ShieldCheck },
    ...(user
      ? [
          { id: "wrapped", label: "Wrapped", icon: Sparkles },
          { id: "guvenlik", label: "Güvenlik", icon: LockKeyhole },
          { id: "baglantilar", label: "Bağlantılar", icon: Link2 },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4 py-5">
      <PageHeader
        eyebrow="Hesap"
        title="Ayarlar"
        description="Görünüm, bildirimler, gizlilik ve hesap güvenliği tek yerde."
      />

      {malStatus ? (
        <p
          role="status"
          className={`flex items-start gap-2 rounded-[var(--radius-card)] border p-3 text-sm ${
            malStatus.tone === "success"
              ? "border-success/40 bg-success/10 text-success"
              : "border-danger/40 bg-danger/10 text-danger"
          }`}
        >
          <Link2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {malStatus.text}
        </p>
      ) : null}

      {/* Bölümler arası hızlı geçiş; kaydırırken üstte kalır. */}
      <nav
        aria-label="Ayar bölümleri"
        className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px))] z-20 -mx-4 border-b border-line bg-bg/85 px-4 py-2 backdrop-blur-md sm:-mx-5 sm:px-5"
      >
        <ul className="rail gap-2">
          {nav.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                <item.icon className="size-3.5" aria-hidden="true" />
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Section
        id="gorunum"
        icon={Palette}
        title="Görünüm"
        description="Tema, vurgu rengi ve yerleşim tercihlerin bu cihazda saklanır."
      >
        <AppearanceSettings />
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
        <Section
          id="hesap"
          icon={UserRound}
          title="Hesap"
          description="Hesabını yönetmek için giriş yap."
        >
          <p className="text-sm text-muted">
            Bildirimler, gizlilik ve hesap güvenliği ayarları için giriş yapman gerekiyor.
          </p>
        </Section>
      )}
    </div>
  );
}
