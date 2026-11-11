import { FileClock } from "lucide-react";
import { AdminSection } from "@/components/admin/AdminSection";
import { AuditLogList } from "@/components/admin/AuditLogList";

export const dynamic = "force-dynamic";

/** Denetim günlüğü: yönetim işlemlerinin son kayıtları. */
export default async function AdminAuditPage() {
  return (
    <AdminSection
      icon={FileClock}
      title="Denetim günlüğü"
      description="Rapor kararları, yaptırımlar, katalog işlemleri ve rol değişiklikleri burada tutulur."
    >
      <AuditLogList />
    </AdminSection>
  );
}
