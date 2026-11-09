import type { Metadata } from "next";
import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";
import { AdultContentSetting } from "@/components/settings/AdultContentSetting";
import { MalConnection } from "@/components/settings/MalConnection";
import { EmailChange } from "@/components/settings/EmailChange";
import { E2eeDevices } from "@/components/settings/E2eeDevices";
import { PasskeyManager } from "@/components/settings/PasskeyManager";
import { PasswordChange } from "@/components/settings/PasswordChange";
import { PlayerPreferences } from "@/components/settings/PlayerPreferences";
import { SessionManager } from "@/components/settings/SessionManager";
import { WrappedVisibilityToggle } from "@/components/settings/WrappedVisibilityToggle";
import { PrivacyToggle } from "@/components/social/PrivacyToggle";
import { ThemePicker } from "@/components/theme/ThemePicker";
import { getMalLink } from "@/lib/integrations/mal-account";
import { getAccountSettings } from "@/lib/core/settings";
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

export default async function SettingsPage({ searchParams }: PageProps) {
  const { mal } = await searchParams;
  const user = await getSessionUser();

  const [pending, accountSettings, malLink] = user
    ? await Promise.all([
        user.isPrivate ? listPendingFollowRequests(user.id).catch(() => []) : Promise.resolve([]),
        getAccountSettings(user.id).catch(() => ({ autoSkipIntro: false, autoplayNextEpisode: true, wrappedPublic: false })),
        getMalLink(user.id).catch(() => null),
      ])
    : [[], { autoSkipIntro: false, autoplayNextEpisode: true, wrappedPublic: false }, null];

  const malStatus = mal ? MAL_STATUS_MESSAGES[mal] : undefined;

  return (
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Ayarlar</h1>

      {malStatus ? (
        <p role="status" className={`rounded-card border border-line bg-surface p-3 text-sm ${malStatus.tone === "success" ? "text-success" : "text-danger"}`}>
          {malStatus.text}
        </p>
      ) : null}

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Görünüm</h2>
        <div className="mt-3">
          <ThemePicker />
        </div>
      </section>

      {user ? (
        <>
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Gizlilik</h2>
            <div className="mt-3">
              <PrivacyToggle
                initialIsPrivate={user.isPrivate}
                initialPending={pending.map((p) => ({ requesterId: p.requesterId, username: p.username }))}
              />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Oynatıcı</h2>
            <div className="mt-3">
              <PlayerPreferences
                initialAutoSkipIntro={accountSettings.autoSkipIntro}
                initialAutoplayNextEpisode={accountSettings.autoplayNextEpisode}
              />
            </div>
          </section>
        </>
      ) : null}

      <section className="rounded-card border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">İçerik</h2>
        <div className="mt-3">
          <AdultContentSetting />
        </div>
      </section>

      {user ? (
        <>
          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Wrapped</h2>
            <div className="mt-3">
              <WrappedVisibilityToggle initialPublic={accountSettings.wrappedPublic} />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Bağlantılı Hesaplar</h2>
            <div className="mt-3">
              <MalConnection initialLink={malLink} />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">E-posta</h2>
            <div className="mt-3">
              <EmailChange />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Şifre</h2>
            <div className="mt-3">
              <PasswordChange />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Geçiş anahtarları</h2>
            <div className="mt-3">
              <PasskeyManager />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Şifreli mesaj cihazları</h2>
            <div className="mt-3">
              <E2eeDevices userId={user.id} />
            </div>
          </section>

          <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Oturumlar</h2>
            <div className="mt-3">
              <SessionManager />
            </div>
          </section>
        </>
      ) : null}

      <PhasePlaceholder
        title="Hesap ve bildirim ayarları"
        description="Bildirim tercihleri."
        phase={7}
      />
    </div>
  );
}
