import { Radar, SlidersHorizontal } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { AdminEmpty, AdminPageHeader } from "@/components/admin/AdminUI";
import { ProviderSettings, type ProviderRow } from "@/components/admin/ProviderSettings";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { listProviderStates } from "@/lib/player/providers";

export const metadata = { title: "Oynatıcı sağlayıcıları" };
export const dynamic = "force-dynamic";

export default async function AdminProvidersPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  if (!hasPermission(permissions, "catalog.edit")) {
    return <AdminEmpty icon={Radar} title="Bu bölüm için yetkin yok" description="Sağlayıcı ayarları katalog düzenleme izni gerektirir." />;
  }

  const states = await listProviderStates().catch(() => []);
  const rows: ProviderRow[] = states.map((state) => ({
    name: state.name,
    enabled: state.enabled,
    priority: state.priority,
    failures: state.failures,
    successes: state.successes,
    lastSuccessAt: state.lastSuccessAt?.toISOString() ?? null,
    lastFailureAt: state.lastFailureAt?.toISOString() ?? null,
    lastDurationMs: state.lastDurationMs,
    open: state.open,
  }));

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        icon={SlidersHorizontal}
        eyebrow="İçerik"
        title="Oynatıcı sağlayıcıları"
        description="Kaynak hangi sitelerden aranır, hangi sırayla denenir ve hangisi geçici olarak atlanıyor. Kod dağıtımı beklemeden müdahale et."
      />
      <ProviderSettings initial={rows} />
    </div>
  );
}
