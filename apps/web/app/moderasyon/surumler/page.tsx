import { Rocket } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminBadge, AdminCard, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { ReleasePublisher } from "@/components/admin/ReleasePublisher";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { getLatestRelease } from "@/lib/system/releases";

export const metadata = { title: "Sürümler" };
export const dynamic = "force-dynamic";

export default async function AdminReleasesPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "releases.publish")) {
    return <AdminEmpty icon={Rocket} title="Bu bölüm için yetkin yok" description="Sürüm yayınlama izni gerekiyor." />;
  }

  const latest = await getLatestRelease().catch(() => null);

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Rocket}
        eyebrow="İçerik"
        title="Sürümler"
        description="Yeni uygulama sürümünü yayınla; sürüm notları güncelleme isteminde ve sürüm notları sayfasında görünür."
        actions={latest ? <AdminBadge tone="primary">Son sürüm {latest.version}</AdminBadge> : null}
      />
      <AdminCard title="Sürüm yayınla" description="Sürüm numarası otomatik artar; kanal ve notları sen seçersin." icon={Rocket}>
        <ReleasePublisher latestVersion={latest?.version ?? null} />
      </AdminCard>
      {latest ? (
        <AdminCard title="Son yayın" description="Yayındaki sürümün özeti" icon={Rocket} padded={false}>
          <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
            {[
              { label: "Sürüm", value: latest.version },
              { label: "Kanal", value: latest.channel },
              { label: "Derleme", value: latest.buildId },
              { label: "Yayın", value: new Date(latest.publishedAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" }) },
            ].map((item) => (
              <div key={item.label} className="bg-card p-3.5">
                <dt className="text-[0.68rem] font-semibold text-muted-foreground">{item.label}</dt>
                <dd className="mt-0.5 truncate text-sm font-bold">{item.value}</dd>
              </div>
            ))}
          </dl>
          {latest.notes.length > 0 ? (
            <ul className="divide-y divide-border/70">
              {latest.notes.map((note, index) => (
                <li key={`${note}-${index}`} className="px-4 py-2.5 text-sm text-muted-foreground">• {note}</li>
              ))}
            </ul>
          ) : null}
        </AdminCard>
      ) : null}
    </div>
  );
}
