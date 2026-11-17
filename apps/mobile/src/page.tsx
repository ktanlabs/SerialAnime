import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePalette } from "./state";
import { space } from "./theme";
import { useLayout } from "./tv";

/**
 * Ekran kabuğu: güvenli alan, yatay boşluk ve (isteğe bağlı) kaydırma.
 * TV'de içerik geniş ekranda ortalanır; satır uzunluğu okunabilir kalır.
 */
export function Page({
  children,
  scroll = true,
  header,
  padded = true,
  contentStyle,
  refreshing,
  onRefresh,
  bottomInset = true,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  header?: React.ReactNode;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
  bottomInset?: boolean;
}) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width, isTV } = useLayout();
  const horizontal = isTV ? space.xxl : space.lg;
  const maxWidth = 1280;
  const sidePadding = width > maxWidth ? (width - maxWidth) / 2 + horizontal : horizontal;

  const inner = (
    <View style={[{ paddingHorizontal: padded ? sidePadding : 0, gap: space.xl }, contentStyle]}>
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.root, { backgroundColor: palette.background, paddingTop: insets.top }]}>
      {header}
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            paddingTop: space.sm,
            paddingBottom: (bottomInset ? insets.bottom : 0) + space.xxxl,
          }}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={Boolean(refreshing)}
                onRefresh={onRefresh}
                tintColor={palette.primary}
                colors={[palette.primary]}
              />
            ) : undefined
          }
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{inner}</View>
      )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
