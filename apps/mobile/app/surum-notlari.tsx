import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote } from "../src/state";
import { radius, space } from "../src/theme";
import { Badge, Card, Skeleton, Txt } from "../src/ui";

/**
 * Sürüm notları — web'deki `/surum-notlari` sayfasının native karşılığı.
 * Veri `/api/version` ucundan gelir; yayın notları sunucuda tutulur.
 */

interface VersionInfo {
  version: string;
  channel: string;
  label: string;
  releasedAt: string | null;
  notes: string[];
}

function fmtDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

export default function ReleaseNotesScreen() {
  const palette = usePalette();
  const { data, loading, reload } = useRemote<VersionInfo>("/api/version");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  return (
    <Page
      header={<AppHeader title="Sürüm notları" subtitle="Neler değişti" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {loading && !data ? (
        <View style={{ gap: space.md }}>
          <Skeleton height={88} radius={radius.card} />
          <Skeleton height={140} radius={radius.card} />
        </View>
      ) : data ? (
        <>
          <Card style={{ gap: space.sm }}>
            <View style={styles.head}>
              <Txt size={22} weight="bold" style={{ letterSpacing: -0.4 }}>
                {data.version}
              </Txt>
              <Badge label={data.channel} tone="primary" />
            </View>
            <Txt size={13} tone="muted">
              {[data.label, fmtDate(data.releasedAt)].filter(Boolean).join(" · ")}
            </Txt>
          </Card>

          <Card style={{ gap: space.md }}>
            <Txt size={12} tone="muted" weight="semibold" style={{ letterSpacing: 0.4 }}>
              DEĞİŞİKLİKLER
            </Txt>
            {data.notes.length === 0 ? (
              <Txt size={13} tone="muted">
                Bu sürüm için ayrıntılı not girilmemiş.
              </Txt>
            ) : (
              data.notes.map((note, index) => (
                <View key={`${index}-${note.slice(0, 12)}`} style={styles.noteRow}>
                  <View style={[styles.dot, { backgroundColor: palette.primary }]} />
                  <Txt size={13.5} style={{ flex: 1, lineHeight: 20 }}>
                    {note}
                  </Txt>
                </View>
              ))
            )}
          </Card>

          <Txt size={12} tone="muted">
            Uygulama sürümü: {data.version}. Web ve uygulama aynı sunucuyu kullandığı için yeni
            özellikler iki tarafta birlikte açılır.
          </Txt>
        </>
      ) : (
        <Card>
          <Txt tone="muted" size={13}>
            Sürüm bilgisi alınamadı. Aşağı çekerek yenile.
          </Txt>
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  noteRow: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
});
