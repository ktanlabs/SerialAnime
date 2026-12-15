import "server-only";

import { db, eq, schema } from "@serialanime/db";
import { writeAuditLog } from "@/lib/moderation/audit";

/** Panelden düzenlenebilen ayarlar; tür ve sınırlar tek yerde tanımlıdır. */
export interface AdminSettingDefinition {
  key: string;
  group: string;
  label: string;
  description: string;
  type: "text" | "textarea" | "number" | "boolean" | "url";
  default: string;
  maxLength?: number;
  min?: number;
  max?: number;
}

export const ADMIN_SETTINGS: readonly AdminSettingDefinition[] = [
  {
    key: "site.name",
    group: "Site kimliği",
    label: "Site adı",
    description: "Üst çubuk, başlık ve paylaşım kartlarında görünen ad.",
    type: "text",
    default: "SerialAnime",
    maxLength: 40,
  },
  {
    key: "site.tagline",
    group: "Site kimliği",
    label: "Slogan",
    description: "Ana sayfa ve tanıtım metinlerinde kullanılan kısa cümle.",
    type: "text",
    default: "Anime günlüğün ve topluluğun",
    maxLength: 120,
  },
  {
    key: "site.description",
    group: "Site kimliği",
    label: "Site açıklaması",
    description: "Arama motorları ve bağlantı önizlemeleri için açıklama.",
    type: "textarea",
    default: "İzle, puanla, listele, tartış ve arkadaşlarınla paylaş.",
    maxLength: 300,
  },
  {
    key: "site.supportEmail",
    group: "Site kimliği",
    label: "Destek e-postası",
    description: "Hata, telif ve hesap taleplerinde gösterilen iletişim adresi.",
    type: "text",
    default: "destek@serialanime.app",
    maxLength: 120,
  },
  {
    key: "site.discordUrl",
    group: "Site kimliği",
    label: "Topluluk bağlantısı",
    description: "Altbilgideki topluluk bağlantısı (https://…).",
    type: "url",
    default: "",
    maxLength: 200,
  },
  {
    key: "maintenance.message",
    group: "Bakım & duyuru",
    label: "Bakım mesajı",
    description: "Bakım modu açıkken aktif duyuru yoksa bu mesaj gösterilir.",
    type: "textarea",
    default: "Kısa bir bakım çalışması yapıyoruz. Biraz sonra tekrar dene.",
    maxLength: 280,
  },
  {
    key: "community.welcomeTitle",
    group: "Topluluk",
    label: "Karşılama başlığı",
    description: "Yeni üyelere gösterilen karşılama kartının başlığı.",
    type: "text",
    default: "SerialAnime'a hoş geldin",
    maxLength: 80,
  },
  {
    key: "community.welcomeBody",
    group: "Topluluk",
    label: "Karşılama metni",
    description: "Yeni üyelere gösterilen kısa karşılama metni.",
    type: "textarea",
    default: "İlk görevini tamamla, günlüğünü doldur ve topluluğa katıl.",
    maxLength: 280,
  },
  {
    key: "player.defaultVolume",
    group: "Oynatıcı",
    label: "Varsayılan ses seviyesi (%)",
    description: "Yeni ziyaretçilerin oynatıcısı bu ses seviyesiyle başlar.",
    type: "number",
    default: "100",
    min: 0,
    max: 100,
  },
  {
    key: "player.autoplayNext",
    group: "Oynatıcı",
    label: "Sonraki bölümü otomatik oynat",
    description: "Bölüm bitince sonraki bölüme geçiş önerilir.",
    type: "boolean",
    default: "true",
  },
  {
    key: "features.invitesRequired",
    group: "Erişim",
    label: "Davetiye zorunlu",
    description: "Açıkken yeni kayıt için davet kodu gerekir.",
    type: "boolean",
    default: "false",
  },
  {
    key: "features.maintenanceBanner",
    group: "Erişim",
    label: "Bakım şeridi",
    description: "Bakım modu kapalıyken üstte bilgilendirme şeridi göster.",
    type: "boolean",
    default: "false",
  },
];

export type AdminSettingsMap = Record<string, string>;

export function defaultSettings(): AdminSettingsMap {
  return Object.fromEntries(ADMIN_SETTINGS.map((def) => [def.key, def.default]));
}

export function parseSettingValue(def: AdminSettingDefinition, raw: unknown): { ok: true; value: string } | { ok: false } {
  if (def.type === "boolean") {
    if (typeof raw === "boolean") return { ok: true, value: raw ? "true" : "false" };
    if (raw === "true" || raw === "false") return { ok: true, value: raw };
    return { ok: false };
  }
  if (def.type === "number") {
    const value = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(value) || !Number.isInteger(value)) return { ok: false };
    if (value < (def.min ?? -Infinity) || value > (def.max ?? Infinity)) return { ok: false };
    return { ok: true, value: String(value) };
  }
  if (typeof raw !== "string") return { ok: false };
  const trimmed = raw.trim();
  if (trimmed.length > (def.maxLength ?? 300)) return { ok: false };
  if (def.type === "url" && trimmed !== "" && !/^https?:\/\//i.test(trimmed)) return { ok: false };
  return { ok: true, value: trimmed };
}

export async function getAdminSettings(): Promise<AdminSettingsMap> {
  const base = defaultSettings();
  try {
    const rows = await db.select().from(schema.siteSetting);
    const known = new Set(ADMIN_SETTINGS.map((def) => def.key));
    for (const row of rows) {
      if (known.has(row.key)) base[row.key] = row.value;
    }
  } catch {
    // Tablo henüz yoksa varsayılanlar döner; panel açılmaya devam eder.
  }
  return base;
}

export async function getPublicSetting(key: string): Promise<string | null> {
  try {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, key)).limit(1);
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export type SettingsPatchResult = { ok: true; settings: AdminSettingsMap } | { ok: false; error: "invalid_settings" };

export async function updateAdminSettings(actorId: string, patch: Record<string, unknown>): Promise<SettingsPatchResult> {
  const defs = new Map(ADMIN_SETTINGS.map((def) => [def.key, def]));
  const updates: Array<{ key: string; value: string }> = [];
  for (const [key, raw] of Object.entries(patch)) {
    const def = defs.get(key);
    if (!def) continue;
    const parsed = parseSettingValue(def, raw);
    if (!parsed.ok) return { ok: false, error: "invalid_settings" };
    updates.push({ key, value: parsed.value });
  }
  if (updates.length === 0) return { ok: true, settings: await getAdminSettings() };

  for (const update of updates) {
    await db
      .insert(schema.siteSetting)
      .values({ key: update.key, value: update.value, updatedBy: actorId })
      .onConflictDoUpdate({
        target: schema.siteSetting.key,
        set: { value: update.value, updatedBy: actorId, updatedAt: new Date() },
      });
  }
  await writeAuditLog({
    actorId,
    action: "settings.update",
    targetType: "site_settings",
    metadata: { keys: updates.map((update) => update.key) },
  });
  return { ok: true, settings: await getAdminSettings() };
}
