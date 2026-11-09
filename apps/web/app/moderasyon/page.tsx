import type { Metadata } from "next";
import Link from "next/link";
import { MODERATION_ENTRY_PERMISSIONS, hasAnyPermission, hasPermission, type Permission } from "@serialanime/shared";
import { AuditLogList } from "@/components/admin/AuditLogList";
import { BugReportQueue } from "@/components/admin/BugReportQueue";
import { AnnouncementManager } from "@/components/admin/AnnouncementManager";
import { DmcaQueue } from "@/components/admin/DmcaQueue";
import { FlagManager } from "@/components/admin/FlagManager";
import { ReleasePublisher } from "@/components/admin/ReleasePublisher";
import { RoleManager } from "@/components/admin/RoleManager";
import { SanctionForm } from "@/components/admin/SanctionForm";
import { VideoSourceManager } from "@/components/admin/VideoSourceManager";
import { ReportQueue } from "@/components/moderation/ReportQueue";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getLatestRelease } from "@/lib/system/releases";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata: Metadata = { title: "Moderasyon Paneli", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-display text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/**
 * Her bölüm KENDİ iznine göre sunucuda koşullu render edilir (gizlemek yetmez diye ilgili API'ler de
 * aynı izni ayrıca zorlar — bkz. `lib/auth/require-permission.ts`). Bir bölümü görmek, o bölümün API'sine
 * erişim anlamına gelmez; iki katmanlı savunma bilinçli.
 */
export default async function ModerationPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const canEnter = hasAnyPermission(permissions, MODERATION_ENTRY_PERMISSIONS);

  if (!user || !canEnter) {
    return (
      <div className="flex flex-col gap-4 py-5">
        <h1 className="font-display text-3xl font-bold tracking-tight">Moderasyon Paneli</h1>
        <p className="text-sm text-muted">
          Bu sayfaya erişim yetkin yok.{" "}
          <Link href="/" className="font-semibold text-accent">
            Ana sayfaya dön
          </Link>
          .
        </p>
      </div>
    );
  }

  const can = (permission: Permission) => hasPermission(permissions, permission);
  const canPublishReleases = can("releases.publish");
  const latestRelease = canPublishReleases ? await getLatestRelease() : null;
  const canSanction = can("users.warn") || can("users.mute") || can("users.ban");

  return (
    <div className="flex flex-col gap-6 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Moderasyon Paneli</h1>

      {can("reports.review") ? (
        <Section title="Bekleyen raporlar">
          <ReportQueue />
        </Section>
      ) : null}

      {can("dmca.review") ? (
        <Section title="DMCA talepleri">
          <DmcaQueue />
        </Section>
      ) : null}

      {can("bugs.review") ? (
        <Section title="Hata bildirimleri">
          <BugReportQueue />
        </Section>
      ) : null}

      {canSanction ? (
        <Section title="Kullanıcı yaptırımı">
          <SanctionForm />
        </Section>
      ) : null}

      {can("roles.manage") ? (
        <Section title="Roller">
          <RoleManager />
        </Section>
      ) : null}

      {can("flags.edit") ? (
        <>
          <Section title="Özellik bayrakları (acil kapatma)">
            <FlagManager />
          </Section>
          <Section title="Duyuru çubuğu">
            <AnnouncementManager />
          </Section>
        </>
      ) : null}

      {can("blog.publish") ? (
        <Section title="Blog">
          <Link href="/blog/yonetim" className="font-semibold text-accent">
            Blog yönetimine git
          </Link>
        </Section>
      ) : null}

      {can("catalog.edit") ? (
        <Section title="Video kaynakları">
          <VideoSourceManager />
        </Section>
      ) : null}

      {canPublishReleases ? (
        <Section title="Sürüm yayınla">
          <ReleasePublisher latestVersion={latestRelease?.version ?? null} />
        </Section>
      ) : null}

      <Section title="Denetim günlüğü">
        <AuditLogList />
      </Section>
    </div>
  );
}
