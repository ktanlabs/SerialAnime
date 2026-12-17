import { Gavel } from "lucide-react";
import { SANCTION_APPEAL_LABELS, SANCTION_LABELS, hasPermission, type Permission } from "@serialanime/shared";
import { AdminBadge, AdminCard, AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { AppealDecision } from "@/components/admin/AppealDecision";
import { SanctionForm } from "@/components/admin/SanctionForm";
import { listRecentSanctions } from "@/lib/admin/sanctions";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";

export const metadata = { title: "Yaptırımlar" };
export const dynamic = "force-dynamic";

const TYPE_TONE: Record<string, "warning" | "sky" | "danger" | "neutral"> = {
  warn: "warning",
  mute: "sky",
  temp_ban: "danger",
  perma_ban: "danger",
};

export default async function AdminSanctionsPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = (permission: Permission) => hasPermission(permissions, permission);

  const canView = can("users.warn") || can("users.mute") || can("users.ban") || can("users.manage");
  if (!canView) {
    return <AdminEmpty icon={Gavel} title="Bu bölüm için yetkin yok" description="Yaptırım yönetimi için kullanıcı izinlerinden biri gerekir." />;
  }

  const canIssue = can("users.warn") || can("users.mute") || can("users.ban");
  const canReviewAppeals = can("users.ban") || can("users.manage");
  const sanctions = await listRecentSanctions(60).catch(() => []);
  const activeCount = sanctions.filter((row) => row.active).length;

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={Gavel}
        eyebrow="Topluluk"
        title="Yaptırımlar"
        description="Uyarı, susturma ve yasaklama kayıtları. Her yaptırım türü kendi iznini ister ve denetim günlüğüne yazılır."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] xl:items-start">
        {canIssue ? (
          <AdminCard title="Yeni yaptırım" description="Kullanıcı adıyla hızlı işlem uygula." icon={Gavel}>
            <SanctionForm allowedTypes={[can("users.warn") ? "warn" : null, can("users.mute") ? "mute" : null, can("users.ban") ? "temp_ban" : null, can("users.ban") ? "perma_ban" : null].filter((value): value is "warn" | "mute" | "temp_ban" | "perma_ban" => value !== null)} />
          </AdminCard>
        ) : null}

        <AdminCard
          title="Son yaptırımlar"
          description={`${sanctions.length} kayıt · ${activeCount} etkin`}
          icon={Gavel}
          padded={false}
          className={canIssue ? undefined : "xl:col-span-2"}
        >
          {sanctions.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">Henüz yaptırım kaydı yok.</p>
          ) : (
            <ul className="divide-y divide-border/70">
              {sanctions.map((row) => (
                <li key={row.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold">@{row.username ?? "silinmiş"}</span>
                      <AdminBadge tone={TYPE_TONE[row.type] ?? "neutral"}>{SANCTION_LABELS[row.type]}</AdminBadge>
                      <AdminBadge tone={row.active ? "danger" : "neutral"}>{row.active ? "Etkin" : "Sonlandı"}</AdminBadge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{row.reason}</p>
                    {row.appealStatus ? (
                      <div className="mt-2 rounded-control border border-border bg-muted/40 p-2.5 text-left">
                        <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                          İtiraz
                          <AdminBadge tone={row.appealStatus === "pending" ? "warning" : row.appealStatus === "approved" ? "sky" : "neutral"}>
                            {SANCTION_APPEAL_LABELS[row.appealStatus]}
                          </AdminBadge>
                        </p>
                        {row.appealMessage ? (
                          <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-muted-foreground">
                            “{row.appealMessage}”
                          </p>
                        ) : null}
                        {row.appealReviewNote ? (
                          <p className="mt-1 text-xs text-muted-foreground">Karar notu: {row.appealReviewNote}</p>
                        ) : null}
                        {row.appealStatus === "pending" && canReviewAppeals ? (
                          <AppealDecision sanctionId={row.id} />
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right text-[0.68rem] leading-relaxed text-muted-foreground">
                    <p>{new Date(row.issuedAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}</p>
                    {row.expiresAt ? (
                      <p>Bitiş: {new Date(row.expiresAt).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}</p>
                    ) : row.type === "perma_ban" ? (
                      <p>Kalıcı</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
