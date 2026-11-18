import { FileClock } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { View } from "react-native";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useRemote, useSession } from "../../src/state";
import { space } from "../../src/theme";
import { Badge, Card, EmptyState, Skeleton, Txt } from "../../src/ui";

/**
 * Denetim günlüğü — sitenin `/moderasyon/kayitlar` sayfasının native karşılığı.
 * Herhangi bir yönetim iznine sahip ekip üyesi okuyabilir; kayıtlar yalnızca okunur.
 */

interface AuditRow {
  id: number;
  actorUsername: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: unknown;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  "report.resolve": "Rapor sonuçlandırıldı",
  "dmca.resolve": "DMCA talebi sonuçlandırıldı",
  "sanction.issue": "Yaptırım uygulandı",
  "content.remove": "İçerik kaldırıldı",
  "role.assign": "Rol atandı",
  "role.revoke": "Rol kaldırıldı",
  "auth.device_pair": "TV cihazı eşleştirildi",
  "catalog.import": "Katalog içe aktarıldı",
  "release.publish": "Sürüm yayınlandı",
  "economy.grant": "XP/kredi dağıtıldı",
};

const DATE_FORMAT = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default function ModerationAuditScreen() {
  const palette = usePalette();
  const { status } = useSession();
  const remote = useRemote<{ entries: AuditRow[] }>(
    status === "auth" ? "/api/admin/audit-log" : null,
  );
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await remote.reload(true);
    setRefreshing(false);
  }, [remote]);

  const entries = remote.data?.entries ?? [];

  return (
    <Page
      header={<AppHeader title="Denetim günlüğü" subtitle="Son yönetim işlemleri" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {status !== "auth" ? (
        <EmptyState title="Yönetim için giriş yap" text="Günlük yetkili hesaplara açıktır." />
      ) : remote.loading && !remote.data ? (
        <View style={{ gap: space.sm }}>
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </View>
      ) : remote.error ? (
        <Card>
          <Txt size={13} tone="danger">
            {remote.error}
          </Txt>
        </Card>
      ) : entries.length === 0 ? (
        <EmptyState title="Kayıt yok" text="Yönetim işlemleri yapıldıkça burada listelenir." />
      ) : (
        <Card padded={false}>
          {entries.map((entry, index) => (
            <View
              key={entry.id}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: space.md,
                padding: space.md,
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: palette.border,
              }}
            >
              <FileClock size={15} color={palette.mutedForeground} style={{ marginTop: 2 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={12.5} weight="semibold">
                  {ACTION_LABELS[entry.action] ?? entry.action}
                </Txt>
                <Txt size={11} tone="muted" numberOfLines={2}>
                  @{entry.actorUsername ?? "sistem"} · {DATE_FORMAT.format(new Date(entry.createdAt))}
                  {entry.targetId ? ` · ${entry.targetType}:${entry.targetId}` : ""}
                </Txt>
              </View>
              <Badge label={entry.targetType} />
            </View>
          ))}
        </Card>
      )}
    </Page>
  );
}
