import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  ArrowUpRight,
  Bug,
  Coins,
  Database,
  FileClock,
  FileWarning,
  Gauge,
  ImageOff,
  LayoutGrid,
  MessageSquare,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { getBaseUrl } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useRemote, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Badge, Button, Card, Divider, EmptyState, Skeleton, Txt, Touch } from "../src/ui";

/**
 * Moderasyon paneli — sitenin `/moderasyon` sayfasının native karşılığı.
 *
 * Yetki kararı sunucuda: `/api/app/moderation` yalnızca izin verilen kullanıcıya sayaçları
 * döner. Uygulama, panelin kendi bölümlerini (raporlar, kullanıcılar, kaynak bulucu, katalog,
 * denetim günlüğü) aynı oturumla web yönetim arayüzünde açar; veri ve işlemler tek yerde kalır.
 */

interface ModerationResponse {
  role: string | null;
  permissions: string[];
  canModerate: boolean;
  counters: {
    anime: number | null;
    posts: number | null;
    users: number | null;
    openReports: number | null;
    openDmca: number | null;
    openBugs: number | null;
    missingCovers: number | null;
  } | null;
  entryPermissions: string[];
}

type IconKey = "reports" | "users" | "content" | "sources" | "economy" | "audit";

const SECTION_ICONS: Record<IconKey, LucideIcon> = {
  reports: ShieldAlert,
  users: Users,
  content: LayoutGrid,
  sources: Radar,
  economy: Coins,
  audit: FileClock,
};

interface SectionLink {
  href: string;
  label: string;
  text: string;
  icon: IconKey;
  permission: string[];
  /** Uygulama içinde açılan bölüm; yoksa aynı oturumla web panelinde açılır. */
  internal?: boolean;
}

const SECTIONS: SectionLink[] = [
  {
    href: "/moderasyon/raporlar",
    label: "Raporlar & talepler",
    text: "Topluluk bildirimleri, DMCA ve hata kayıtları",
    icon: "reports",
    permission: ["reports.review", "dmca.review", "bugs.review"],
    internal: true,
  },
  {
    href: "/moderasyon/kullanicilar",
    label: "Kullanıcılar & yaptırımlar",
    text: "Uyarı, susturma, geçici ve kalıcı yasak",
    icon: "users",
    permission: ["users.warn", "users.mute", "users.ban", "roles.manage"],
    internal: true,
  },
  {
    href: "/moderasyon/kaynaklar",
    label: "Kaynak bulucu",
    text: "Anime ara, bölüm aralığını tara, eksik kaynakları gör",
    icon: "sources",
    permission: ["catalog.edit"],
  },
  {
    href: "/moderasyon/icerik",
    label: "İçerik & katalog",
    text: "Katalog doldurma, popup, bayraklar, sürümler",
    icon: "content",
    permission: ["catalog.edit", "flags.edit", "blog.publish", "releases.publish"],
  },
  {
    href: "/moderasyon/ekonomi",
    label: "Ekonomi",
    text: "XP ve kredi dağıtımı",
    icon: "economy",
    permission: ["xp.configure"],
  },
  {
    href: "/moderasyon/kayitlar",
    label: "Denetim günlüğü",
    text: "Son yönetim işlemlerinin kaydı",
    icon: "audit",
    permission: [],
    internal: true,
  },
];

export default function ModerationScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { status } = useSession();
  const remote = useRemote<ModerationResponse>(
    status === "auth" ? "/api/app/moderation" : null,
  );

  const open = (href: string) => {
    void WebBrowser.openBrowserAsync(`${getBaseUrl()}${href}`).catch(() => undefined);
  };

  const openSection = (section: SectionLink) => {
    if (section.internal) {
      router.push(section.href as never);
      return;
    }
    open(section.href);
  };

  if (status !== "auth") {
    return (
      <Page header={<AppHeader title="Moderasyon" back />}>
        <EmptyState
          title="Yönetim için giriş yap"
          text="Moderasyon paneli yetkili hesaplara açıktır."
          actionLabel="Giriş yap"
          onAction={() => router.push("/giris")}
        />
      </Page>
    );
  }

  if (remote.loading && !remote.data) {
    return (
      <Page header={<AppHeader title="Moderasyon" back />}>
        <Skeleton height={90} radius={radius.card} />
        <Skeleton height={64} radius={radius.card} />
        <Skeleton height={64} radius={radius.card} />
      </Page>
    );
  }

  const data = remote.data;

  if (!data || !data.canModerate) {
    return (
      <Page header={<AppHeader title="Moderasyon" back />}>
        <EmptyState
          title="Bu bölüm sana kapalı"
          text="Hesabında moderasyon izni yok. Yetki gerekiyorsa bir yöneticiyle görüşebilirsin."
          actionLabel="Geri dön"
          onAction={() => router.back()}
        />
      </Page>
    );
  }

  const counters = data.counters;
  const tiles: { icon: LucideIcon; label: string; value: number | null; hint?: string }[] = [
    { icon: Database, label: "Anime kaydı", value: counters?.anime ?? null },
    { icon: MessageSquare, label: "Gönderi", value: counters?.posts ?? null },
    { icon: Users, label: "Üye", value: counters?.users ?? null },
    {
      icon: ImageOff,
      label: "Kapak bekleyen",
      value: counters?.missingCovers ?? null,
      hint: "Katalogdan doldurulabilir",
    },
  ];

  const queues = [
    data.permissions.includes("reports.review")
      ? { label: "Topluluk raporları", count: counters?.openReports ?? null, icon: ShieldAlert, href: "/moderasyon/raporlar" }
      : null,
    data.permissions.includes("dmca.review")
      ? { label: "DMCA talepleri", count: counters?.openDmca ?? null, icon: FileWarning, href: "/moderasyon/raporlar" }
      : null,
    data.permissions.includes("bugs.review")
      ? { label: "Hata bildirimleri", count: counters?.openBugs ?? null, icon: Bug, href: "/moderasyon/raporlar" }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  const visibleSections = SECTIONS.filter(
    (section) =>
      section.permission.length === 0 ||
      section.permission.some((permission) => data.permissions.includes(permission)),
  );

  return (
    <Page header={<AppHeader title="Moderasyon" subtitle={data.role ?? "Yönetim"} back />}>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Txt weight="bold" size={26} style={{ letterSpacing: -0.8, flex: 1 }}>
            Yönetim
          </Txt>
          <Badge label={data.role ?? "Yetkili"} tone="primary" />
        </View>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Sayaçlar ve bekleyen işler. Raporlar, yaptırımlar ve günlük uygulamada; katalog ve
          yayın editörleri aynı oturumla web panelinde açılır.
        </Txt>
      </View>

      <View style={styles.tiles}>
        {tiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Card key={tile.label} style={styles.tile}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Icon size={13} color={palette.primary} />
                <Txt size={10} weight="semibold" tone="muted" style={{ letterSpacing: 0.4 }}>
                  {tile.label.toLocaleUpperCase("tr")}
                </Txt>
              </View>
              <Txt size={22} weight="bold">
                {tile.value === null ? "—" : tile.value.toLocaleString("tr-TR")}
              </Txt>
              {tile.hint ? (
                <Txt size={10} tone="muted" numberOfLines={2}>
                  {tile.hint}
                </Txt>
              ) : null}
            </Card>
          );
        })}
      </View>

      {queues.length > 0 ? (
        <Card padded={false}>
          <View style={styles.cardHead}>
            <ShieldAlert size={15} color={palette.mutedForeground} />
            <Txt size={13} weight="semibold" style={{ flex: 1 }}>
              Bekleyen işler
            </Txt>
          </View>
          {queues.map((queue) => {
            const Icon = queue.icon;
            return (
              <View key={queue.label}>
                <Divider />
                <Touch
                  onPress={() => router.push(queue.href as never)}
                  scaleOnPress={false}
                  accessibilityLabel={queue.label}
                >
                  <View style={styles.queueRow}>
                    <Icon size={15} color={palette.mutedForeground} />
                    <Txt size={13} weight="medium" style={{ flex: 1 }}>
                      {queue.label}
                    </Txt>
                    {queue.count === null ? (
                      <Badge label="—" />
                    ) : queue.count > 0 ? (
                      <Badge label={`${queue.count} bekliyor`} tone="danger" />
                    ) : (
                      <Badge label="temiz" tone="success" />
                    )}
                    <ArrowUpRight size={14} color={palette.mutedForeground} />
                  </View>
                </Touch>
              </View>
            );
          })}
        </Card>
      ) : null}

      <Card padded={false}>
        <View style={styles.cardHead}>
          <Gauge size={15} color={palette.mutedForeground} />
          <Txt size={13} weight="semibold" style={{ flex: 1 }}>
            Bölümler
          </Txt>
        </View>
        {visibleSections.map((section) => {
          const Icon = SECTION_ICONS[section.icon];
          return (
            <View key={section.href}>
              <Divider />
              <Touch
                onPress={() => openSection(section)}
                scaleOnPress={false}
                accessibilityLabel={section.label}
              >
                <View style={styles.sectionRow}>
                  <View
                    style={[
                      styles.sectionIcon,
                      { backgroundColor: palette.accent, borderColor: palette.border },
                    ]}
                  >
                    <Icon size={15} color={palette.accentForeground} />
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Txt size={13.5} weight="semibold">
                      {section.label}
                    </Txt>
                    <Txt size={11} tone="muted" style={{ lineHeight: 16 }}>
                      {section.text}
                    </Txt>
                  </View>
                  <ArrowUpRight size={14} color={palette.mutedForeground} />
                </View>
              </Touch>
            </View>
          );
        })}
      </Card>

      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button
          label="Web paneli"
          icon={<ShieldCheck size={15} color={palette.primaryForeground} />}
          onPress={() => open("/moderasyon")}
          style={{ flex: 1 }}
        />
        <Button label="Yenile" variant="outline" onPress={() => void remote.reload()} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: { flexBasis: "47%", flexGrow: 1, gap: 2, padding: space.md },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    minHeight: 48,
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.field,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
