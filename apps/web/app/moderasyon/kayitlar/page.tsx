import { FileClock } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/AdminUI";
import { AuditLogList } from "@/components/admin/AuditLogList";

export const metadata = { title: "Denetim günlüğü" };
export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={FileClock}
        eyebrow="Sistem"
        title="Denetim günlüğü"
        description="Rapor kararları, yaptırımlar, katalog işlemleri, rol değişiklikleri ve ayar güncellemeleri burada tutulur. Kayıtlar değiştirilemez."
      />
      <AuditLogList />
    </div>
  );
}
