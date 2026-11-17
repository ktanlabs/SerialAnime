import { Compass, Home, Library, MessageSquare, User } from "lucide-react-native";
import { usePathname, useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "./state";
import { font, hit, space } from "./theme";
import { useLayout } from "./tv";
import { Touch, Txt } from "./ui";

const TABS = [
  { href: "/", label: "Ana sayfa", icon: Home, match: (path: string) => path === "/" },
  { href: "/kesfet", label: "Keşfet", icon: Compass, match: (path: string) => path.startsWith("/kesfet") },
  { href: "/kitaplik", label: "Kitaplık", icon: Library, match: (path: string) => path.startsWith("/kitaplik") },
  { href: "/topluluk", label: "Topluluk", icon: MessageSquare, match: (path: string) => path.startsWith("/topluluk") },
  { href: "/profil", label: "Profil", icon: User, match: (path: string) => path.startsWith("/profil") },
] as const;

/**
 * Alt gezinme. Sitenin alt sekme çubuğuyla aynı mantık: tek çizgi üst kenar, gölge yok,
 * etkin sekme vurgu rengiyle. TV'de hedefler ve yazılar büyür (10 ft mesafeden okunur).
 *
 * Kendi gezinmesini `useRouter`/`usePathname` ile kurar: rota adlarına bağımlı değildir.
 */
export function AppTabBar() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { isTV } = useLayout();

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
      {TABS.map((tab) => {
        const active = tab.match(pathname ?? "/");
        const Icon = tab.icon;
        return (
          <Touch
            key={tab.href}
            accessibilityLabel={tab.label}
            onPress={() => router.navigate(tab.href)}
            style={styles.item}
            scaleOnPress={false}
          >
            <View style={[styles.itemInner, { minHeight: isTV ? 64 : hit }]}>
              <Icon
                size={isTV ? 26 : 21}
                strokeWidth={active ? 2.3 : 1.8}
                color={active ? palette.primary : palette.mutedForeground}
              />
              <Txt
                size={isTV ? 13 : 10.5}
                style={{
                  color: active ? palette.primary : palette.mutedForeground,
                  fontFamily: active ? font.semibold : font.medium,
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
    paddingTop: space.sm,
  },
  item: { flex: 1, justifyContent: "center" },
  itemInner: { alignItems: "center", justifyContent: "center", gap: 3, flex: 1 },
});
