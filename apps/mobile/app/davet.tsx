import { useRouter } from "expo-router";
import { Gift, Share2, UserPlus } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { SectionBlock } from "../src/section";
import { usePalette, useRemote, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Card, Skeleton, Txt } from "../src/ui";

/**
 * Davet — web'deki `/davet` sayfasının native karşılığı.
 * Kod `/api/invites` ile üretilir (sunucu tarafında kalıcıdır), paylaşım sistem sayfasıyla yapılır.
 */

interface InviteInfo {
  code: string;
  link: string;
  invitedCount: number;
}

export default function InviteScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const { data, loading, reload } = useRemote<InviteInfo>(status === "auth" ? "/api/invites" : null);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload(true);
    setRefreshing(false);
  }, [reload]);

  const share = async () => {
    if (!data) return;
    await Share.share({
      message: `SerialAnime'e katıl — anime izle, listelerini paylaş, serini büyüt: ${data.link}`,
      url: data.link,
    }).catch(() => undefined);
  };

  return (
    <Page
      header={<AppHeader title="Davet et" subtitle="Arkadaşını getir" back />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {status !== "auth" ? (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Gift size={18} color={palette.sakura} />
            <Txt weight="semibold" size={16}>
              Davet kodun hesabına bağlı
            </Txt>
          </View>
          <Txt tone="muted" size={13}>
            Giriş yaptıktan sonra kişisel davet bağlantın burada görünür.
          </Txt>
          <Button label="Giriş yap" onPress={() => router.push("/giris")} />
        </Card>
      ) : loading && !data ? (
        <Skeleton height={180} radius={radius.card} />
      ) : data ? (
        <>
          <SectionBlock index="01" title="Davet kodun" hint="Tek kullanımlık değil" accent="sakura">
            <Card style={{ alignItems: "center", gap: space.sm, paddingVertical: space.xl }}>
              <Txt size={11.5} tone="muted" weight="semibold">
                KOD
              </Txt>
              <Txt size={30} weight="bold" style={{ letterSpacing: 3 }}>
                {data.code}
              </Txt>
              <Txt size={12} tone="muted" align="center" numberOfLines={2}>
                {data.link}
              </Txt>
            </Card>
            <Button label="Bağlantıyı paylaş" icon={<Share2 size={16} color={palette.primaryForeground} />} onPress={share} full />
          </SectionBlock>

          <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: palette.accent, borderRadius: radius.card },
              ]}
            >
              <UserPlus size={18} color={palette.accentForeground} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={12} tone="muted">
                Katılan arkadaş
              </Txt>
              <Txt size={17} weight="bold" style={{ fontVariant: ["tabular-nums"] }}>
                {data.invitedCount}
              </Txt>
            </View>
          </Card>

          <Txt size={12} tone="muted">
            Davet ettiğin kişi hesabını tamamladığında sayı artar. Aynı bağlantı birden fazla kişiyle
            paylaşılabilir.
          </Txt>
        </>
      ) : (
        <Card>
          <Txt tone="muted" size={13}>
            Davet bilgisi yüklenemedi. Aşağı çekerek yenile.
          </Txt>
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  iconBox: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
});
