import { Radar } from "lucide-react";
import { hasPermission, type Permission } from "@serialanime/shared";
import { ProviderSettings, type ProviderRow } from "@/components/admin/ProviderSettings";
import { EmptyState, PageHeader } from "@/components/ui/kit";
import { getPermissionsForUser } from "@/lib/auth/rbac";
import { getSessionUser } from "@/lib/auth/viewer";
import { listProviderStates } from "@/lib/player/providers";

export const metadata = { title: "Oynatıcı kaynakları" };
export const dynamic = "force-dynamic";

/**
 * Sağlayıcı ayarları — kaynak bulucudan ayrı sekme.
 *
 * Buradaki tek iş: hangi sağlayıcı denenir, hangi sırada. Bir site bozulduğunda kapatmak için
 * kod dağıtımı beklemezsin.
 */
export default async function AdminProvidersPage() {
  const user = await getSessionUser();
  const permissions = user ? await getPermissionsForUser(user.id) : new Set<Permission>();
  const can = hasPermission(permissions, "catalog.edit");

  if (!can) {
    return (
      <EmptyState
        icon={Radar}
        title="Bu bölüm için yetkin yok"
        description="Sağlayıcı ayarları katalog düzenleme izni gerektirir."
      />
    );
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
    <div className="flex flex-col gap-4">
      <PageHeader
        eyebrow="Oynatıcı"
        title="Sağlayıcı kaynakları"
        description="Kaynak hangi sitelerden aranır, hangi sırayla denenir ve hangisi geçici olarak atlanıyor."
      />
      <ProviderSettings initial={rows} />
    </div>
  );
}
