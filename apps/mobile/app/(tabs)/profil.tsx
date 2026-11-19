import { useFocusEffect, useRouter } from "expo-router";
import {
  Bell,
  ChevronRight,
  ListVideo,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { AppHeader } from "../../src/header";
import { Page } from "../../src/page";
import { usePalette, useRemote, useSession, useToast } from "../../src/state";
import { ProfileShowcaseBlock } from "../../src/showcase";
import { font, radius, space } from "../../src/theme";
import type { LibraryResponse, ProfileResponse } from "../../src/types";
import {
  Avatar,
  Button,
  Card,
  Divider,
  EmptyState,
  SectionHeader,
  Touch,
  Txt,
  bannerColors,
} from "../../src/ui";

/** Profil sekmesi: kimlik, kitaplık özeti ve ayar kısayolları. */
export default function ProfileTab() {
  const router = useRouter();
  const palette = usePalette();
  const { user, status, unread, signOut, bootstrap } = useSession();
  const { toast } = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const library = useRemote<LibraryResponse>(
    status === "auth" ? "/api/app/library?filter=all" : null,
  );
  // Vitrin ayrı uçtan gelir: kütüphane yanıtı sıralamayı taşımaz.
  const ownProfile = useRemote<ProfileResponse>(
    status === "auth" && user?.username
      ? `/api/app/profile/${encodeURIComponent(user.username)}`
      : null,
  );

  useFocusEffect(
    useCallback(() => {
      if (status === "auth") void library.reload(true);
    }, [library, status]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([library.reload(true), ownProfile.reload(true)]);
    setRefreshing(false);
  }, [library, ownProfile]);

  if (status !== "auth" || !user) {
    return (
      <Page header={<AppHeader title="Profil" />}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Profil
        </Txt>
        <EmptyState
          title="Henüz giriş yapmadın"
          text="İzleme geçmişin, puanların ve topluluk hesabın için giriş yap ya da ücretsiz hesap aç."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
        <Button label="Ücretsiz hesap aç" variant="outline" onPress={() => router.push("/kayit")} full />
      </Page>
    );
  }

  const items = library.data?.items ?? [];
  const watching = items.filter((item) => item.status === "watching").length;
  const completed = items.filter((item) => item.status === "completed").length;
  const rated = items.filter((item) => item.rating !== null).length;

  return (
    <Page
      header={<AppHeader title="Profil" subtitle="Kitaplığın ve hesabın" />}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {/* Banner: sitedeki renk degradesi; seçim ayarlardan yapılır. */}
      <View
        style={{
          height: 88,
          borderRadius: 14,
          backgroundColor: bannerColors(user.bannerKey)[1],
          justifyContent: "flex-end",
          padding: space.md,
        }}
      >
        <View style={styles.head}>
          <Avatar uri={user.image} name={user.name} size={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt weight="bold" size={20} style={{ letterSpacing: -0.4 }} numberOfLines={1}>
              {user.name}
            </Txt>
            <Txt tone="muted" size={13}>
              @{user.username ?? "kullanici"}
            </Txt>
            {user.frozen ? (
              <Txt size={12} tone="danger">
                Hesabın dondurulmuş
              </Txt>
            ) : null}
          </View>
        </View>
      </View>

      {user.bio ? (
        <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
          {user.bio}
        </Txt>
      ) : null}

      <ProfileShowcaseBlock showcase={ownProfile.data?.showcase} />

      <Card padded={false}>
        <View style={styles.statsRow}>
          <Stat label="Kitaplık" value={items.length} />
          <Divider style={styles.statDivider} />
          <Stat label="İzliyorum" value={watching} />
          <Divider style={styles.statDivider} />
          <Stat label="Bitirdim" value={completed} />
          <Divider style={styles.statDivider} />
          <Stat label="Puanladım" value={rated} />
        </View>
      </Card>

      {bootstrap?.balance ? (
        <Card style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Sparkles size={15} color={palette.mikan} strokeWidth={2} />
            <Txt size={13} weight="semibold">
              {bootstrap.balance.xp} XP
            </Txt>
            <Txt size={12} tone="muted">
              · {bootstrap.balance.credits} kredi
            </Txt>
          </View>
          <Txt size={12} tone="muted">
            Görevleri tamamlayıp puan kazan; marketten görünüm eşyaları al.
          </Txt>
        </Card>
      ) : null}

      <SectionHeader index="01" title="Hesap" />
      <Card padded={false}>
        <MenuRow
          icon={<ListVideo size={17} color={palette.mutedForeground} />}
          label="Listelerim"
          onPress={() => router.push("/listelerim")}
        />
        <Divider />
        <MenuRow
          icon={<Sparkles size={17} color={palette.mutedForeground} />}
          label="Wrapped"
          onPress={() => router.push("/wrapped")}
        />
        <Divider />
        <MenuRow
          icon={<Bell size={17} color={palette.mutedForeground} />}
          label="Bildirimler"
          value={unread > 0 ? String(unread) : undefined}
          onPress={() => router.push("/bildirimler")}
        />
        <Divider />
        <MenuRow
          icon={<MessageSquare size={17} color={palette.mutedForeground} />}
          label="Mesajlar"
          onPress={() => router.push("/mesajlar")}
        />
        <Divider />
        <MenuRow
          icon={<Trophy size={17} color={palette.mutedForeground} />}
          label="Liderlik ve seri"
          onPress={() => router.push("/liderlik")}
        />
        <Divider />
        <MenuRow
          icon={<Settings size={17} color={palette.mutedForeground} />}
          label="Ayarlar ve görünüm"
          onPress={() => router.push("/ayarlar")}
        />
        <Divider />
        <MenuRow
          icon={<ShieldCheck size={17} color={palette.mutedForeground} />}
          label="Gizlilik ve güvenlik"
          onPress={() => router.push("/ayarlar")}
        />
      </Card>

      <Button
        label="Çıkış yap"
        variant="outline"
        icon={<LogOut size={15} color={palette.destructive} />}
        onPress={async () => {
          await signOut();
          toast("Çıkış yapıldı");
        }}
        full
      />
      <Txt tone="muted" size={11} align="center">
        SerialAnime · sürüm {bootstrap?.release?.label ?? "1.0.0"}
      </Txt>
    </Page>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: space.md }}>
      <Txt weight="bold" size={18}>
        {value}
      </Txt>
      <Txt size={10.5} tone="muted">
        {label}
      </Txt>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  value,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Touch onPress={onPress} scaleOnPress={false} accessibilityLabel={label}>
      <View style={styles.menuRow}>
        {icon}
        <Txt size={14} weight="medium" style={{ flex: 1, fontFamily: font.medium }}>
          {label}
        </Txt>
        {value ? (
          <View style={[styles.countPill, { backgroundColor: palette.accent }]}>
            <Txt size={10.5} weight="semibold" style={{ color: palette.accentForeground }}>
              {value}
            </Txt>
          </View>
        ) : null}
        <ChevronRight size={15} color={palette.mutedForeground} />
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: space.lg },
  statsRow: { flexDirection: "row", alignItems: "center" },
  statDivider: { width: StyleSheet.hairlineWidth, height: 28 },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    minHeight: 50,
  },
  countPill: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
});
