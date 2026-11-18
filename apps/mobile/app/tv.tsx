import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { KeyRound, MonitorPlay, QrCode, Smartphone, Tv } from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { getBaseUrl } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette } from "../src/state";
import { radius, space } from "../src/theme";
import { Badge, Button, Card, Divider, Txt } from "../src/ui";

/**
 * TV — büyük ekran yüzeyi ve cihaz eşleştirme.
 *
 * Televizyonda `serialanime.us.ci/tv` kumanda odaklı arayüzü açar; `tv/esle` ise QR ile
 * telefon oturumunu TV'ye aktarır. Bu ekran o iki yüzeye giden gerçek bağlantıları verir ve
 * eşleştirmenin nasıl işlediğini anlatır (telefon zaten oturum sahibi olduğu için onay
 * adımı tarayıcıda tamamlanır).
 */

const STEPS = [
  {
    icon: Tv,
    title: "TV'de SerialAnime'i aç",
    text: "Televizyonun tarayıcısında serialanime.us.ci/tv adresini aç. Yön tuşlarıyla gezinen, büyük kartlı arayüz gelir.",
  },
  {
    icon: QrCode,
    title: "Eşleştirme ekranına geç",
    text: "TV'de “Telefonla giriş” seçeneğini aç. Ekranda tek kullanımlık bir QR ve kod görünür.",
  },
  {
    icon: Smartphone,
    title: "Telefonla onayla",
    text: "QR'ı okut ya da kodu gir. Onay, bu telefondaki oturumu TV'ye aktarır; kod bir kez kullanılır ve kısa sürede dolar.",
  },
];

export default function TvScreen() {
  const router = useRouter();
  const palette = usePalette();

  const open = (path: string) => {
    void WebBrowser.openBrowserAsync(`${getBaseUrl()}${path}`).catch(() => undefined);
  };

  return (
    <Page header={<AppHeader title="TV" subtitle="Büyük ekran ve eşleştirme" back />}>
      <View style={{ gap: space.xs }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          TV görünümü
        </Txt>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Aynı katalog, kumanda için tasarlanmış bir yüzeyde. Telefonundaki oturumu QR ile aktar;
          kaldığın yerden devam et.
        </Txt>
      </View>

      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <MonitorPlay size={17} color={palette.primary} />
          <Txt size={14} weight="semibold" style={{ flex: 1 }}>
            TV arayüzünü aç
          </Txt>
          <Badge label="Kumanda" tone="primary" />
        </View>
        <Txt size={12} tone="muted" style={{ lineHeight: 18 }}>
          Öne çıkanlar, bu sezon, trend ve yeni eklenenler; odaklanan kart ok tuşlarıyla seçilir.
        </Txt>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button label="TV'yi aç" onPress={() => open("/tv")} style={{ flex: 1 }} />
          <Button label="Eşleştir" variant="outline" onPress={() => open("/tv/esle")} style={{ flex: 1 }} />
        </View>
      </Card>

      <View style={{ gap: space.md }}>
        <Txt size={13} weight="bold" style={{ letterSpacing: -0.2 }}>
          Nasıl çalışır
        </Txt>
        <Card padded={false}>
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <View key={step.title}>
                {index > 0 ? <Divider /> : null}
                <View style={styles.step}>
                  <View
                    style={[
                      styles.stepIcon,
                      { backgroundColor: palette.accent, borderColor: palette.border },
                    ]}
                  >
                    <Icon size={16} color={palette.accentForeground} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt size={13.5} weight="semibold">
                      {step.title}
                    </Txt>
                    <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
                      {step.text}
                    </Txt>
                  </View>
                </View>
              </View>
            );
          })}
        </Card>
      </View>

      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <KeyRound size={15} color={palette.mikan} />
          <Txt size={13} weight="semibold">
            Güvenlik
          </Txt>
        </View>
        <Txt size={11.5} tone="muted" style={{ lineHeight: 18 }}>
          Eşleştirme kodu tek kullanımlıktır ve kısa sürede dolar. Onaylandığında TV, telefonundaki
          oturumla giriş yapar; şifren TV'ye hiç girmez. İstediğin an Ayarlar → Açık oturumlar
          bölümünden diğer cihazların oturumunu kapatabilirsin.
        </Txt>
        <Button
          label="Açık oturumları yönet"
          variant="outline"
          onPress={() => router.push("/ayarlar")}
        />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", alignItems: "flex-start", gap: space.md, padding: space.md },
  stepIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.field,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
