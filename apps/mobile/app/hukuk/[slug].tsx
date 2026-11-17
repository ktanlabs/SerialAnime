import * as Application from "expo-application";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, Info } from "lucide-react-native";
import React from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SERVER_URL, getBaseUrl } from "../../src/api";
import { LoadingBlock, usePalette, useRemote } from "../../src/state";
import { radius, space } from "../../src/theme";
import { Card, Divider, EmptyState, Txt, Touch } from "../../src/ui";

interface LegalSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
  after?: string[];
}

interface LegalDoc {
  title: string;
  intro: string[];
  sections: LegalSection[];
}

const TITLES: Record<string, string> = {
  sartlar: "Kullanım Şartları",
  gizlilik: "Gizlilik Politikası",
  "topluluk-kurallari": "Topluluk Kuralları",
  cerezler: "Çerezler",
  dmca: "Telif Hakkı (DMCA)",
};

/**
 * Yasal sayfalar uygulama içinde açılır: metinler siteyle aynı kaynaktan gelir
 * (`/api/app/legal/[slug]`) ve native tipografiyle çizilir — tarayıcıya çıkılmaz.
 */
export default function LegalScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ slug: string }>();
  const slug = String(params.slug ?? "");
  const isAbout = slug === "hakkinda";

  const { data, loading, error } = useRemote<{ document: LegalDoc }>(
    isAbout ? null : `/api/app/legal/${slug}`,
  );

  const title = isAbout ? "Uygulama hakkında" : (data?.document.title ?? TITLES[slug] ?? "Belge");

  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top }}>
      <View style={[styles.header, { borderBottomColor: palette.border }]}>
        <Touch onPress={() => router.back()} accessibilityLabel="Geri" hitSlop={8}>
          <View style={styles.backButton}>
            <ArrowLeft size={19} color={palette.foreground} />
          </View>
        </Touch>
        <Txt weight="bold" size={16} numberOfLines={2} style={{ flex: 1 }}>
          {title}
        </Txt>
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: space.lg,
          paddingBottom: insets.bottom + space.xxxl,
          gap: space.lg,
        }}
      >
        {isAbout ? (
          <>
            <Card style={{ gap: space.sm }}>
              <Txt size={16} weight="semibold">
                SerialAnime
              </Txt>
              <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
                Anime günlüğün ve topluluğun: aynı hesap, aynı listeler, aynı topluluk. Uygulama
                sitenin kendi API&apos;sini kullanır; veriler web ile ortaktır.
              </Txt>
              <Divider />
              <InfoRow label="Sürüm" value={Application.nativeApplicationVersion ?? "—"} />
              <InfoRow label="Yapı" value={Application.nativeBuildVersion ?? "—"} />
              <InfoRow label="Platform" value={Platform.OS === "ios" ? "iOS" : Platform.OS === "android" ? "Android" : Platform.OS} />
              <InfoRow label="Sunucu" value={getBaseUrl()} />
            </Card>
            <Card style={{ gap: space.xs }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Info size={15} color={palette.mutedForeground} />
                <Txt size={13} weight="semibold">
                  Sunucu adresi sabittir
                </Txt>
              </View>
              <Txt size={12} tone="muted" style={{ lineHeight: 18 }}>
                Uygulama her zaman {SERVER_URL.replace(/^https?:\/\//, "")} adresine bağlanır; adres
                ayarlardan değiştirilemez. Böylece oturum, listeler ve topluluk her cihazda aynı
                sunucuda kalır.
              </Txt>
            </Card>
          </>
        ) : loading && !data ? (
          <LoadingBlock label="Belge yükleniyor" />
        ) : error || !data ? (
          <EmptyState
            title="Belge açılamadı"
            text={error ?? "İçerik bulunamadı."}
            actionLabel="Geri dön"
            onAction={() => router.back()}
          />
        ) : (
          <>
            {data.document.intro.map((paragraph, index) => (
              <Txt key={`intro-${index}`} size={13} style={{ lineHeight: 21 }}>
                {paragraph}
              </Txt>
            ))}

            {data.document.sections.map((section, index) => (
              <View key={`${section.heading}-${index}`} style={{ gap: space.sm }}>
                <View style={{ flexDirection: "row", gap: space.sm, alignItems: "baseline" }}>
                  <Txt size={11} weight="semibold" tone="primary">
                    {String(index + 1).padStart(2, "0")}
                  </Txt>
                  <Txt size={15} weight="semibold" style={{ flex: 1, lineHeight: 21 }}>
                    {section.heading}
                  </Txt>
                </View>
                {(section.paragraphs ?? []).map((paragraph, pIndex) => (
                  <Txt
                    key={`p-${pIndex}`}
                    size={13}
                    tone="default"
                    style={{ lineHeight: 21, color: palette.mutedForeground }}
                  >
                    {paragraph}
                  </Txt>
                ))}
                {(section.items ?? []).length ? (
                  <View style={{ gap: space.xs }}>
                    {(section.items ?? []).map((item, itemIndex) => (
                      <View key={`i-${itemIndex}`} style={{ flexDirection: "row", gap: space.sm }}>
                        <Txt size={13} tone="primary" style={{ lineHeight: 21 }}>
                          •
                        </Txt>
                        <Txt
                          size={13}
                          style={{ flex: 1, lineHeight: 21, color: palette.mutedForeground }}
                        >
                          {item}
                        </Txt>
                      </View>
                    ))}
                  </View>
                ) : null}
                {(section.after ?? []).map((paragraph, aIndex) => (
                  <Txt
                    key={`a-${aIndex}`}
                    size={13}
                    style={{ lineHeight: 21, color: palette.mutedForeground }}
                  >
                    {paragraph}
                  </Txt>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 26 }}>
      <Txt size={12.5} tone="muted" style={{ width: 80 }}>
        {label}
      </Txt>
      <Txt size={12.5} weight="medium" style={{ flex: 1, textAlign: "right" }} numberOfLines={2}>
        {value}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
});
