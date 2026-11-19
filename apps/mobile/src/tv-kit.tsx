import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable as RNPressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { usePalette } from "./state";
import { font, space } from "./theme";

/**
 * TV yüzeyinin ortak parçaları.
 *
 * Eşleştirme ve arama ekranları ayrı dosyalara taşındı; odak halkası ve yükleme göstergesi
 * hepsinde aynı davrandığı için burada tek kaynak olarak duruyor.
 */

export type TvPressableState = { focused: boolean; pressed: boolean };

/**
 * Odak bilincini her düğmeye tek yerden veren sarmalayıcı.
 *
 * React Native'in `Pressable` stil geri çağrısı yalnızca `pressed` verir; TV'de gezinmenin tek
 * geri bildirimi odaktır. Bu sarmalayıcı `focused` durumunu da geçirir, böylece her kart kendi
 * odak halkasını çizer ve kumandayla nerede olduğun her zaman görünür.
 */
export function Pressable({
  style,
  onFocus,
  onBlur,
  children,
  ...rest
}: {
  style?: StyleProp<ViewStyle> | ((state: TvPressableState) => StyleProp<ViewStyle>);
  onFocus?: () => void;
  onBlur?: () => void;
  children?: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  hasTVPreferredFocus?: boolean;
  accessibilityLabel?: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <RNPressable
      {...rest}
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => {
        setFocused(false);
        onBlur?.();
      }}
      style={
        typeof style === "function" ? (state) => style({ focused, pressed: state.pressed }) : style
      }
    >
      {children}
    </RNPressable>
  );
}

export function TvLoading({ label, compact }: { label: string; compact?: boolean }) {
  const palette = usePalette();
  return (
    <View style={[styles.loadingRoot, compact && { paddingVertical: space.xl }]}>
      <ActivityIndicator color={palette.primary} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingRoot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    paddingVertical: 80,
  },
  loadingText: { color: "rgba(255,255,255,0.55)", fontFamily: font.medium, fontSize: 13.5 },
});
