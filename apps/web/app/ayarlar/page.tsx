import type { Metadata } from "next";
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
import { getMalLink } from "@/lib/integrations/mal-account";
import { getAccountSettings } from "@/lib/core/settings";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "@/lib/core/notification-prefs";
import { listPendingFollowRequests } from "@/lib/community/social";
import { getSessionUser } from "@/lib/auth/viewer";
import type { ReactNode } from "react";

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

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-sm sm:p-5">
      <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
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

  return (
    <div className="flex flex-col gap-4 py-5">
      <header>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-[2.1rem]">Ayarlar</h1>
        <p className="mt-1 text-sm text-muted">Görünüm, bildirimler, gizlilik ve hesap güvenliği.</p>
      </header>

      {malStatus ? (
        <p
          role="status"
          className={`rounded-[var(--radius-card)] border border-line bg-surface p-3 text-sm ${
            malStatus.tone === "success" ? "text-success" : "text-danger"
          }`}
        >
          {malStatus.text}
        </p>
      ) : null}

      <Section title="Görünüm" description="Tema, vurgu rengi ve yerleşim tercihlerin bu cihazda saklanır.">
        <AppearanceSettings />
      </Section>

      {user ? (
        <Section title="Bildirimler" description="Hangi bildirimleri görmek istediğini seç.">
          <NotificationPreferences initial={accountSettings} />
        </Section>
      ) : null}

      <Section title="Gizlilik ve içerik">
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
          <Section title="Wrapped" description="Aylık özetinin profilde görünmesini seç.">
            <WrappedVisibilityToggle initialPublic={accountSettings.wrappedPublic} />
          </Section>

          <Section title="Hesap güvenliği">
            <div className="flex flex-col gap-5">
              <div>
                <h3 className="mb-2 text-[0.8rem] font-semibold text-muted">E-posta</h3>
                <EmailChange />
              </div>
              <div>
                <h3 className="mb-2 text-[0.8rem] font-semibold text-muted">Şifre</h3>
                <PasswordChange />
              </div>
              <div>
                <h3 className="mb-2 text-[0.8rem] font-semibold text-muted">Geçiş anahtarları</h3>
                <PasskeyManager />
              </div>
              <div>
                <h3 className="mb-2 text-[0.8rem] font-semibold text-muted">Şifreli mesaj cihazları</h3>
                <E2eeDevices userId={user.id} />
              </div>
              <div>
                <h3 className="mb-2 text-[0.8rem] font-semibold text-muted">Oturumlar</h3>
                <SessionManager />
              </div>
            </div>
          </Section>

          <Section title="Bağlantılı hesaplar">
            <MalConnection initialLink={malLink} />
          </Section>
        </>
      ) : (
        <Section title="Hesap" description="Hesabını yönetmek için giriş yap.">
          <p className="text-sm text-muted">
            Bildirimler, gizlilik ve hesap güvenliği ayarları için giriş yapman gerekiyor.
          </p>
        </Section>
      )}
    </div>
  );
}
