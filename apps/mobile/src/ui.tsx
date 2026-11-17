import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { mediaUrl } from "./api";
import { usePalette } from "./state";
import { font, hit, radius, space, type } from "./theme";

/**
 * Temel bileşenler — sitenin görsel dilinin native karşılığı.
 *
 * Kurallar: tek çizgi (1 px) ayırıcı, gölge yok, kart içinde kart yok, her dokunma hedefi
 * en az 44 px, metin asla gradyanla değil düz renkle. TV'de aynı bileşenler odak halkası kazanır.
 */

type Weight = "regular" | "medium" | "semibold" | "bold";
type Tone = "default" | "muted" | "primary" | "danger" | "inverse" | "success";

const weightToFont: Record<Weight, string> = {
  regular: font.regular,
  medium: font.medium,
  semibold: font.semibold,
  bold: font.bold,
};

export interface TxtProps {
  children?: React.ReactNode;
  weight?: Weight;
  tone?: Tone;
  size?: number;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  align?: "left" | "center" | "right";
}

export function Txt({
  children,
  weight = "regular",
  tone = "default",
  size,
  style,
  numberOfLines,
  align,
}: TxtProps) {
  const palette = usePalette();
  const color =
    tone === "muted"
      ? palette.mutedForeground
      : tone === "primary"
        ? palette.primary
        : tone === "danger"
          ? palette.destructive
          : tone === "success"
            ? palette.success
            : tone === "inverse"
              ? palette.primaryForeground
              : palette.foreground;
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        { fontFamily: weightToFont[weight], color, fontSize: size ?? 15, lineHeight: (size ?? 15) * 1.4 },
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */

export interface TouchProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** TV'de ilk odaklanan öğe. */
  hasTVPreferredFocus?: boolean;
  /** Dokunuşta küçülme animasyonu (kompakt liste öğelerinde kapatılabilir). */
  scaleOnPress?: boolean;
  accessibilityLabel?: string;
  hitSlop?: number;
}

export function Touch({
  children,
  onPress,
  onLongPress,
  disabled,
  style,
  hasTVPreferredFocus,
  scaleOnPress = true,
  accessibilityLabel,
  hitSlop,
}: TouchProps) {
  const palette = usePalette();
  const scale = useRef(new Animated.Value(1)).current;
  const [focused, setFocused] = useState(false);

  const animate = (to: number) => {
    Animated.spring(scale, {
      toValue: to,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      focusable={!disabled}
      hasTVPreferredFocus={hasTVPreferredFocus}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={hitSlop}
      onPressIn={() => scaleOnPress && animate(0.98)}
      onPressOut={() => scaleOnPress && animate(1)}
      onPress={
        onPress
          ? () => {
              void Haptics.selectionAsync().catch(() => undefined);
              onPress();
            }
          : undefined
      }
      onLongPress={onLongPress}
      style={[
        { opacity: disabled ? 0.45 : 1 },
        focused
          ? { borderWidth: 2, borderColor: palette.ring, borderRadius: radius.card + 2 }
          : null,
        style,
      ]}
    >
      <Animated.View style={[{ transform: [{ scale }] }, focused ? styles.flex : null]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: "primary" | "outline" | "ghost" | "danger";
  size?: "md" | "lg";
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  loading,
  disabled,
  full,
  style,
}: ButtonProps) {
  const palette = usePalette();
  const [pressed, setPressed] = useState(false);

  const background =
    variant === "primary" ? (pressed ? palette.primaryHover : palette.primary) : "transparent";
  const foreground =
    variant === "primary"
      ? palette.primaryForeground
      : variant === "danger"
        ? palette.destructive
        : palette.foreground;
  const border =
    variant === "outline" ? palette.border : variant === "danger" ? palette.destructive : "transparent";

  return (
    <Touch onPress={onPress} disabled={disabled || loading} style={[{ width: full ? "100%" : undefined }, style]}>
      <View
        onTouchStart={() => setPressed(true)}
        onTouchEnd={() => setPressed(false)}
        style={[
          styles.button,
          {
            backgroundColor: background,
            borderColor: border,
            borderWidth: variant === "ghost" ? 0 : 1,
            minHeight: size === "lg" ? 52 : hit,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={foreground} size="small" />
        ) : (
          <>
            {icon}
            <Text
              style={{
                color: foreground,
                fontFamily: font.semibold,
                fontSize: size === "lg" ? 16 : 15,
              }}
            >
              {label}
            </Text>
          </>
        )}
      </View>
    </Touch>
  );
}

/* -------------------------------------------------------------------------- */

export function Card({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const palette = usePalette();
  return (
    <View
      style={[
        {
          backgroundColor: palette.card,
          borderColor: palette.border,
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: radius.card,
          padding: padded ? space.lg : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Profil bannerı. Sitede banner bir renk degradesidir (`banner-preset-*`); aynı anahtarlar
 * native tarafta gradyan çiftlerine çevrilir — desen ya da görsel yok, metin her temada okunur.
 */
const BANNER_COLORS: Record<string, [string, string, string]> = {
  sakura: ["#3b1226", "#7a2245", "#e1497a"],
  ink: ["#0b0d12", "#1c2431", "#4a5a76"],
  dawn: ["#2a1630", "#7c3f52", "#e39420"],
  tide: ["#07202b", "#0e4152", "#2b8ca3"],
  night: ["#05060a", "#141a2b", "#3b4a75"],
  paper: ["#e8e2d6", "#d6cdbc", "#b9ad97"],
  moss: ["#101b14", "#26402c", "#528a5f"],
};

export function bannerColors(key?: string | null): [string, string, string] {
  return BANNER_COLORS[key ?? "sakura"] ?? BANNER_COLORS.sakura!;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const palette = usePalette();
  return (
    <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: palette.border }, style]} />
  );
}

/* -------------------------------------------------------------------------- */

export function SectionHeader({
  index,
  title,
  hint,
  actionLabel,
  onAction,
}: {
  index?: string;
  title: string;
  hint?: string | null;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const palette = usePalette();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionTitleRow}>
        {index ? (
          <Text style={{ color: palette.primary, fontFamily: font.semibold, fontSize: 11.5 }}>
            {index}
          </Text>
        ) : null}
        <Text
          numberOfLines={1}
          style={[type.section, { color: palette.foreground, fontFamily: font.semibold, flexShrink: 1 }]}
        >
          {title}
        </Text>
        {hint ? (
          <Text numberOfLines={1} style={{ color: palette.mutedForeground, fontSize: 12, flexShrink: 1 }}>
            {hint}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Touch onPress={onAction} accessibilityLabel={actionLabel} hitSlop={8}>
          <Text style={{ color: palette.primary, fontFamily: font.medium, fontSize: 13 }}>
            {actionLabel}
          </Text>
        </Touch>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const palette = usePalette();
  return (
    <Touch onPress={onPress} accessibilityLabel={label}>
      <View
        style={{
          minHeight: 36,
          paddingHorizontal: space.md + 2,
          justifyContent: "center",
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: active ? palette.primary : palette.border,
          backgroundColor: active ? palette.accent : "transparent",
        }}
      >
        <Text
          style={{
            fontSize: 13,
            fontFamily: active ? font.semibold : font.medium,
            color: active ? palette.accentForeground : palette.mutedForeground,
          }}
        >
          {label}
        </Text>
      </View>
    </Touch>
  );
}

/* -------------------------------------------------------------------------- */

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
  autoCapitalize = "none",
  error,
  hint,
  multiline,
  onSubmit,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "sentences" | "words";
  error?: string | null;
  hint?: string;
  multiline?: boolean;
  onSubmit?: () => void;
  maxLength?: number;
}) {
  const palette = usePalette();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? palette.destructive : focused ? palette.ring : palette.border;

  return (
    <View style={{ gap: space.sm }}>
      <Text style={{ color: palette.mutedForeground, fontFamily: font.medium, fontSize: 12.5 }}>
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={palette.mutedForeground}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        multiline={multiline}
        maxLength={maxLength}
        returnKeyType={onSubmit ? "done" : "next"}
        style={{
          minHeight: multiline ? 96 : 48,
          borderWidth: 1,
          borderColor,
          borderRadius: radius.field,
          paddingHorizontal: space.md,
          paddingVertical: multiline ? space.md : 0,
          color: palette.foreground,
          fontFamily: font.regular,
          fontSize: 16,
          backgroundColor: palette.background,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
      {error ? (
        <Text style={{ color: palette.destructive, fontSize: 12.5 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ color: palette.mutedForeground, fontSize: 12.5 }}>{hint}</Text>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */

export function Avatar({
  uri,
  name,
  size = 40,
}: {
  uri?: string | null;
  name?: string | null;
  size?: number;
}) {
  const palette = usePalette();
  const initials = (name ?? "?")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // `user.image` göreli gelir (`/avatars/…`): native görüntüleyici mutlak adres ister.
  const resolved = mediaUrl(uri);
  if (resolved) {
    return (
      <Image
        source={{ uri: resolved }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: palette.muted }}
        contentFit="cover"
        transition={150}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: palette.accent,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: palette.accentForeground, fontFamily: font.semibold, fontSize: size * 0.36 }}>
        {initials || "?"}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------------------- */

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "primary" | "danger" | "success";
}) {
  const palette = usePalette();
  const color =
    tone === "primary"
      ? palette.accentForeground
      : tone === "danger"
        ? palette.destructive
        : tone === "success"
          ? palette.success
          : palette.mutedForeground;
  const background =
    tone === "primary"
      ? palette.accent
      : tone === "danger"
        ? "transparent"
        : tone === "success"
          ? "transparent"
          : palette.muted;
  return (
    <View
      style={{
        backgroundColor: background,
        borderWidth: tone === "danger" || tone === "success" ? 1 : 0,
        borderColor: color,
        borderRadius: radius.sm,
        paddingHorizontal: 7,
        paddingVertical: 2,
      }}
    >
      <Text style={{ color, fontFamily: font.semibold, fontSize: 10.5, letterSpacing: 0.3 }}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

export function ProgressBar({ value, height = 3 }: { value: number; height?: number }) {
  const palette = usePalette();
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <View style={{ height, backgroundColor: palette.surface3, borderRadius: height }}>
      <View
        style={{
          width: `${clamped}%`,
          height,
          backgroundColor: palette.primary,
          borderRadius: height,
        }}
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */

export function Skeleton({ height = 16, width, radius: r = 8 }: { height?: number; width?: number | string; radius?: number }) {
  const palette = usePalette();
  const opacity = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={{
        height,
        width: width ?? "100%",
        borderRadius: r,
        backgroundColor: palette.muted,
        opacity,
      }}
    />
  );
}

export function EmptyState({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const palette = usePalette();
  return (
    <View style={{ alignItems: "center", gap: space.md, paddingVertical: space.xxl }}>
      <Text style={[type.section, { color: palette.foreground, fontFamily: font.semibold }]}>{title}</Text>
      {text ? (
        <Text style={{ color: palette.mutedForeground, fontSize: 13.5, textAlign: "center", maxWidth: 320 }}>
          {text}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="outline" /> : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */

/** Alt sayfa (modal): oynatıcıda bölüm seçimi, katalogda süzgeç. */
export function AppSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Klavye açıldığında alt sayfa yukarı kayar: yazı alanı klavyenin altında kalmaz. */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.sheetBackdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
              paddingBottom: insets.bottom + space.lg,
              maxHeight: "82%",
            },
          ]}
        >
          <View style={styles.sheetHandleWrap}>
            <View style={[styles.sheetHandle, { backgroundColor: palette.lineStrong }]} />
          </View>
          <View style={styles.sheetHeader}>
            <Txt weight="semibold" size={17}>
              {title}
            </Txt>
            <Touch onPress={onClose} accessibilityLabel="Kapat" hitSlop={10}>
              <Txt tone="muted" size={13}>
                Kapat
              </Txt>
            </Touch>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: space.lg }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Row({
  children,
  style,
  gap = space.md,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
}) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.field,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingTop: space.xs,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "baseline", gap: space.sm, flexShrink: 1 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  sheetHandleWrap: { alignItems: "center", paddingVertical: space.sm },
  sheetHandle: { width: 36, height: 4, borderRadius: 2 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: space.md,
  },
});
