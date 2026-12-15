import { Ban, Bug, FileWarning, ShieldAlert } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminCard, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { BugReportQueue } from "@/components/admin/BugReportQueue";
import { DmcaQueue } from "@/components/admin/DmcaQueue";
import { StreamBlockList } from "@/components/admin/StreamBlockList";
import { ReportQueue } from "@/components/moderation/ReportQueue";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Raporlar & talepler" };
export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  const sections = [
    can("reports.review") ? (
      <AdminCard key="reports" icon={ShieldAlert} title="Topluluk raporları" description="Bekleyen bildirimler; karar verildiğinde içerik kaldırılır ya da rapor reddedilir.">
        <ReportQueue />
      </AdminCard>
    ) : null,
    can("dmca.review") ? (
      <AdminCard key="dmca" icon={FileWarning} title="DMCA talepleri" description="Telif bildirimleri: kabul, ret ya da karşı bildirim olarak kapatılır. Karşı bildirim kabul edilince engel kalkar.">
        <DmcaQueue />
      </AdminCard>
    ) : null,
    can("dmca.review") ? (
      <AdminCard key="blocks" icon={Ban} title="Engellenen içerikler" description="Oynatması kapatılan bölümler; engel kaldırılınca oynatma yeniden çözülür.">
        <StreamBlockList />
      </AdminCard>
    ) : null,
    can("bugs.review") ? (
      <AdminCard key="bugs" icon={Bug} title="Hata bildirimleri" description="Kullanıcıların gönderdiği teknik sorunlar; kapatınca kayıt kapanır.">
        <BugReportQueue />
      </AdminCard>
    ) : null,
  ].filter(Boolean);

  if (sections.length === 0) {
    return <AdminEmpty icon={ShieldAlert} title="Bu bölüm için yetkin yok" description="Rapor inceleme izni gerekiyor." />;
  }

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={ShieldAlert}
        eyebrow="Topluluk"
        title="Raporlar & talepler"
        description="Topluluk bildirimleri, telif talepleri, oynatma engelleri ve hata kayıtları. Her kuyruk kendi iznine bağlıdır."
      />
      <div className="flex flex-col gap-4">{sections}</div>
    </div>
  );
}
