import { useRouter } from "expo-router";
import { Coins, Store } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { api, ApiError } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { SectionBlock } from "../src/section";
import { usePalette, useRemote, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Badge, Button, Card, Chip, Skeleton, Txt } from "../src/ui";

/**
 * Market — web'deki `/market` sayfasının native karşılığı.
 * `/api/market` kataloğu ve bakiyeyi, `/api/market/purchase|equip` satın alma ve kuşanmayı yönetir.
 */

interface MarketItem {
  id: string;
  kind: string;
  title: string;
  description: string;
  priceCredits: number;
  rarity: string;
  collection: string;
  owned: boolean;
  equipped: boolean;
}

const KIND_LABEL: Record<string, string> = {
  frame: "Çerçeveler",
  avatar: "Avatarlar",
  banner: "Bannerlar",
  title: "Unvanlar",
  badge_showcase_slot: "Rozet vitrini",
};

export default function MarketScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { data, loading, reload } = useRemote<{ items: MarketItem[]; credits: number }>(
    status === "auth" ? "/api/market" : null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const items = data?.items ?? [];
  const kinds = Array.from(new Set(items.map((item) => item.kind)));
  const visible = kind ? items.filter((item) => item.kind === kind) : items;

  const run = async (task: () => Promise<unknown>, key: string) => {
    setBusy(key);
    try {
      await task();
      await reload(true);
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.status === 402
            ? "Yeterli Sakura yok."
            : error.status === 409
              ? "Bu öğe zaten sende."
              : "İşlem tamamlanamadı."
          : "Bağlantı kurulamadı.";
      Alert.alert("Market", message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page
      header={<AppHeader title="Market" subtitle="Sakura ile kozmetikler" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {status !== "auth" ? (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Store size={18} color={palette.primary} />
            <Txt weight="semibold" size={16}>
              Market hesabına bağlı
            </Txt>
          </View>
          <Txt tone="muted" size={13}>
            Sakura bakiyen ve satın aldığın kozmetikler hesabında saklanır.
          </Txt>
          <Button label="Giriş yap" onPress={() => router.push("/giris")} />
        </Card>
      ) : loading && !data ? (
        <View style={{ gap: space.md }}>
          <Skeleton height={64} radius={radius.card} />
          <Skeleton height={120} radius={radius.card} />
          <Skeleton height={120} radius={radius.card} />
        </View>
      ) : (
        <>
          <Card style={styles.balance}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Coins size={18} color={palette.mikan} />
              <Txt size={12.5} tone="muted" weight="semibold">
                Sakura bakiyesi
              </Txt>
            </View>
            <Txt size={24} weight="bold" style={{ fontVariant: ["tabular-nums"] }}>
              {data?.credits ?? 0}
            </Txt>
          </Card>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Chip label="Tümü" active={kind === null} onPress={() => setKind(null)} />
            {kinds.map((entry) => (
              <Chip
                key={entry}
                label={KIND_LABEL[entry] ?? entry}
                active={kind === entry}
                onPress={() => setKind(entry)}
              />
            ))}
          </View>

          <SectionBlock index="01" title="Katalog" hint={`${visible.length} öğe`} accent="mikan">
            {visible.map((item) => (
              <Card key={item.id} padded={false} style={styles.item}>
                <View style={styles.itemHead}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt size={14} weight="semibold" numberOfLines={1}>
                      {item.title}
                    </Txt>
                    <Txt size={11} tone="muted" numberOfLines={1}>
                      {item.collection}
                    </Txt>
                  </View>
                  <Badge
                    label={item.rarity}
                    tone={item.rarity === "mythic" || item.rarity === "legendary" ? "primary" : "neutral"}
                  />
                </View>
                <Txt size={12.5} tone="muted" numberOfLines={2}>
                  {item.description}
                </Txt>
                <View style={styles.itemFoot}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Coins size={13} color={palette.mikan} />
                    <Txt size={12.5} weight="semibold">
                      {item.priceCredits}
                    </Txt>
                  </View>
                  {item.equipped ? (
                    <Button
                      label="Çıkar"
                      variant="outline"
                      size="md"
                      loading={busy === `${item.id}-equip`}
                      onPress={() =>
                        run(
                          () =>
                            api("/api/market/equip", {
                              method: "POST",
                              body: { itemId: null, kind: item.kind },
                            }),
                          `${item.id}-equip`,
                        )
                      }
                    />
                  ) : item.owned ? (
                    <Button
                      label="Kuşan"
                      loading={busy === `${item.id}-equip`}
                      onPress={() =>
                        run(
                          () => api("/api/market/equip", { method: "POST", body: { itemId: item.id } }),
                          `${item.id}-equip`,
                        )
                      }
                    />
                  ) : (
                    <Button
                      label="Satın al"
                      loading={busy === `${item.id}-buy`}
                      onPress={() =>
                        run(
                          () => api("/api/market/purchase", { method: "POST", body: { itemId: item.id } }),
                          `${item.id}-buy`,
                        )
                      }
                    />
                  )}
                </View>
              </Card>
            ))}
          </SectionBlock>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  balance: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: space.md,
  },
  item: { padding: space.md, gap: space.sm },
  itemHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  itemFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
});
