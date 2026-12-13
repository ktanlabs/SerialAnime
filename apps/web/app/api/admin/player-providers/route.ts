import { requirePermission } from "@/lib/auth/require-permission";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { writeAuditLog } from "@/lib/moderation/audit";
import { isKnownProvider, listProviderStates, setProviderSetting } from "@/lib/player/providers";

export const dynamic = "force-dynamic";

/** Yönetici ayarı: sağlayıcı listesi (sıra, açık/kapalı, sağlık). */
export async function GET(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  return jsonOk({ providers: await listProviderStates().catch(() => []) });
}

/**
 * Sağlayıcıyı aç/kapat ya da sırasını değiştir.
 * Gövde: `{ name: string, enabled?: boolean, priority?: number }`.
 *
 * Değişiklik anında geçerli olur: oynatıcı her çözümleme isteğinde bu ayarı okur.
 */
export async function POST(request: Request) {
  const check = await requirePermission(request, "catalog.edit");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  const name = typeof body?.name === "string" ? body.name : "";
  if (!isKnownProvider(name)) return jsonError("invalid_provider", 400);

  const enabled = typeof body?.enabled === "boolean" ? body.enabled : undefined;
  const rawPriority = body?.priority;
  const priority =
    typeof rawPriority === "number" && Number.isFinite(rawPriority)
      ? Math.max(0, Math.min(999, Math.trunc(rawPriority)))
      : undefined;
  if (enabled === undefined && priority === undefined) return jsonError("invalid_body", 400);

  await setProviderSetting(name, { enabled, priority });

  await writeAuditLog({
    actorId: check.user.id,
    action: "player.provider_settings",
    targetType: "provider",
    targetId: name,
    metadata: { enabled: enabled ?? null, priority: priority ?? null },
  }).catch(() => undefined);

  return jsonOk({ providers: await listProviderStates().catch(() => []) });
}
