import { Compass, Home, LogIn, MessageCircle, MessagesSquare, User, UserPlus } from "lucide-react-native";
import { usePathname, useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette, useSession } from "./state";
import { hit, space } from "./theme";
import { useLayout } from "./tv";
import { Touch, Txt } from "./ui";

/**
 * Alt gezinme (v2 kabuk) — beş hedef: Ana Sayfa · Keşfet · Topluluk · Mesajlar · Profil.
 * Keşfet çubuğa taşındı; Ayarlar çubuktan çıkarıldı ve başlıktaki menüden açılır (profil ve
 * kitaplık da aynı menüde). Girişsiz ziyaretçide misafir çubuğu görünür:
 * Ana Sayfa · Keşfet · Topluluk · Giriş · Kayıt.
 *
 * Etkin sekme hem renkle hem simgenin arkasındaki yumuşak kapsülle işaretlenir; etiket her zaman
 * görünür. TV'de hedefler ve yazılar büyür (10 ft mesafeden okunur).
 */

const GUEST_TABS = [
  { href: "/", label: "Ana Sayfa", icon: Home, match: (path: string) => path === "/" },
  { href: "/kesfet", label: "Keşfet", icon: Compass, match: (path: string) => path.startsWith("/kesfet") },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare, match: (path: string) => path.startsWith("/topluluk") },
  { href: "/giris", label: "Giriş", icon: LogIn, match: (path: string) => path.startsWith("/giris") },
  { href: "/kayit", label: "Kayıt", icon: UserPlus, match: (path: string) => path.startsWith("/kayit") },
] as const;

const MEMBER_TABS = [
  { href: "/", label: "Ana Sayfa", icon: Home, match: (path: string) => path === "/" },
  { href: "/kesfet", label: "Keşfet", icon: Compass, match: (path: string) => path.startsWith("/kesfet") },
  { href: "/topluluk", label: "Topluluk", icon: MessagesSquare, match: (path: string) => path.startsWith("/topluluk") },
  { href: "/mesajlar", label: "Mesajlar", icon: MessageCircle, match: (path: string) => path.startsWith("/mesajlar") },
  { href: "/profil", label: "Profil", icon: User, match: (path: string) => path.startsWith("/profil") },
] as const;

export function AppTabBar() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { isTV } = useLayout();
  const { status } = useSession();

  const tabs = status === "auth" ? MEMBER_TABS : GUEST_TABS;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: palette.card,
          borderTopColor: palette.border,
          paddingBottom: isTV ? space.md : Math.max(insets.bottom, space.sm),
        },
      ]}
    >
      {tabs.map((tab) => {
        const active = tab.match(pathname ?? "/");
        const Icon = tab.icon;
        return (
          <Touch
            key={tab.href}
            accessibilityLabel={tab.label}
            onPress={() => router.navigate(tab.href as never)}
            style={styles.item}
            scaleOnPress={false}
          >
            <View style={[styles.itemInner, { minHeight: isTV ? 64 : hit }]}>
              <View
                style={[
                  styles.iconPill,
                  { backgroundColor: active ? palette.accent : "transparent" },
                ]}
              >
                <Icon
                  size={isTV ? 26 : 20}
                  strokeWidth={active ? 2.2 : 1.8}
                  color={active ? palette.primary : palette.mutedForeground}
                />
              </View>
              <Txt
                size={isTV ? 13 : 10}
                numberOfLines={1}
                style={{
                  color: active ? palette.primary : palette.mutedForeground,
                  fontWeight: active ? "600" : "500",
                }}
              >
                {tab.label}
              </Txt>
            </View>
          </Touch>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.xs,
  },
  item: { flex: 1, justifyContent: "center" },
  itemInner: { alignItems: "center", justifyContent: "center", gap: 2, flex: 1 },
  iconPill: {
    width: 44,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
