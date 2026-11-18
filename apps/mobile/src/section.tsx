import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { StyleSheet, View } from "react-native";
import { usePalette } from "./state";
import { radius, space } from "./theme";
import type { Palette } from "./theme";
import { Txt, Touch } from "./ui";

/**
 * Numaralı bölüm kartı — sitenin ana sayfa `SectionBlock`'unun native karşılığı.
 *
 * Her bölüm kendi renkli başlık bandını, yumuşak renk geçişini ve yuvarlatılmış çerçevesini
 * taşır; kaydırırken yeni bir bölümün başladığı hemen görülür. Renkler paletten türetilir
 * (web'deki `color-mix` karşılığı: iki hex rengin ağırlıklı karışımı), böylece üç tema da
 * aynı görsel hiyerarşiyi korur.
 */

export type SectionAccent = "primary" | "sakura" | "mikan";

const TONE: Record<SectionAccent, (palette: Palette) => string> = {
  primary: (palette) => palette.primary,
  sakura: (palette) => palette.sakura,
  mikan: (palette) => palette.mikan,
};

function parseHex(value: string): [number, number, number] {
  const hex = value.replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((part) => part + part).join("") : hex;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

/** `weight` kadar `a`, kalanı `b` — web'deki `color-mix(in oklab, a X%, b)` yaklaşık eşi. */
function mix(a: string, b: string, weight: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const channel = (x: number, y: number) =>
    Math.round(x * weight + y * (1 - weight))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(ar, br)}${channel(ag, bg)}${channel(ab, bb)}`;
}

export function SectionBlock({
  index,
  title,
  hint,
  accent = "primary",
  actionLabel,
  onAction,
  children,
}: {
  index: string;
  title: string;
  hint?: string | null;
  accent?: SectionAccent;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  const palette = usePalette();
  const tone = TONE[accent](palette);
  const glow = mix(tone, palette.card, 0.16);
  const border = mix(tone, palette.border, 0.34);
  const chip = mix(tone, palette.card, 0.14);

  return (
    <View style={[styles.block, { borderColor: border }]}>
      <LinearGradient
        colors={[glow, palette.card]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Üst kenarda bölüm renginde ince şerit. */}
      <LinearGradient
        colors={[tone, "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.stripe}
      />

      <View style={styles.head}>
        <View style={[styles.index, { backgroundColor: tone }]}>
          <Txt size={11.5} weight="bold" style={{ color: "#ffffff", letterSpacing: 0.2 }}>
            {index}
          </Txt>
        </View>
        <Txt size={17} weight="bold" numberOfLines={1} style={{ flex: 1, letterSpacing: -0.3 }}>
          {title}
        </Txt>
        {hint ? (
          <View style={[styles.chip, { backgroundColor: chip }]}>
            <Txt size={10.5} weight="semibold" tone="muted" numberOfLines={1}>
              {hint}
            </Txt>
          </View>
        ) : null}
        {actionLabel && onAction ? (
          <Touch onPress={onAction} accessibilityLabel={actionLabel} hitSlop={8}>
            <Txt size={12} weight="medium" tone="primary">
              {actionLabel}
            </Txt>
          </Touch>
        ) : null}
      </View>

      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    borderRadius: radius.sheet,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: "hidden",
  },
  stripe: { height: 3 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  index: {
    height: 26,
    minWidth: 26,
    paddingHorizontal: 6,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: 140,
  },
  body: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.md },
});
