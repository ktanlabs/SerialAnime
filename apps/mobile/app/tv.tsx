import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ArrowRight, KeyRound, QrCode, ShieldCheck, Smartphone, Tv } from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { SvgUri } from "react-native-svg";
import { getBaseUrl } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Badge, Button, Card, Divider, Txt } from "../src/ui";

/**
 * TV — telefondan büyük ekrana geçiş rehberi.
 *
 * Televizyon yüzeyi artık sitede değil, Android uygulamasının içinde: aynı APK TV'de
 * açıldığında kendiliğinden büyük ekran moduna geçer ve ilk ekranda QR ile eşleştirme ister.
 * Bu ekran, telefonundaki kullanıcıya TV uygulamasını nasıl kuracağını ve eşleştirmenin nasıl
 * çalıştığını anlatır; indirme sayfasının QR'ını gösterir.
 */

const STEPS = [
  {
    icon: Tv,
    title: "TV'ye uygulamayı kur",
    text: "Android TV'de tarayıcıdan serialanime.us.ci/uygulama-indir adresini aç, APK'yı indir ve kur. Uygulama TV ana ekranında kendi afişiyle görünür.",
  },
  {
    icon: QrCode,
    title: "TV'de QR ekranını aç",
    text: "Uygulama TV'de açılınca kendiliğinden büyük ekran moduna girer. İlk ekranda tek kullanımlık bir QR ve 6 haneli kod görünür.",
  },
  {
    icon: Smartphone,
    title: "Telefonunla onayla",
    text: "QR'ı okut ya da kodu serialanime.us.ci/esle adresine gir. Onaylandığında TV senin oturumunla giriş yapar; kaldığın yer, listeler ve mesajlar hazır gelir.",
  },
] as const;

export default function TvScreen() {
  const router = useRouter();
  const palette = usePalette();
  const { user } = useSession();

  const downloadUrl = `${getBaseUrl()}/uygulama-indir`;
  const qrUrl = `${getBaseUrl()}/api/tv/qr?path=${encodeURIComponent("/uygulama-indir")}`;

  const open = (path: string) => {
    void WebBrowser.openBrowserAsync(`${getBaseUrl()}${path}`).catch(() => undefined);
  };

  return (
    <Page header={<AppHeader title="TV" subtitle="Büyük ekranda izle" back />}>
      <View style={{ gap: space.xs }}>
        <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
          Televizyonda SerialAnime
        </Txt>
        <Txt size={12.5} tone="muted" style={{ lineHeight: 19 }}>
          Aynı uygulama, aynı hesap. TV'de kumandayla gezilen raflar, kaldığın yerden devam ve
          telefonla QR eşleştirme — şifre TV'ye hiç girmez.
        </Txt>
      </View>

      <Card padded={false} style={{ overflow: "hidden" }}>
        <View style={styles.qrRow}>
          <View style={styles.qrFrame}>
            <SvgUri uri={qrUrl} width={132} height={132} />
          </View>
          <View style={{ flex: 1, gap: space.xs }}>
            <Txt size={13.5} weight="semibold">
              TV'ye kurmak için okut
            </Txt>
            <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
              QR, indirme sayfasını açar. Android TV'de tarayıcı yoksa aynı APK'yı USB bellekten
              kurabilirsin.
            </Txt>
            <Button
              label="İndirme sayfası"
              variant="outline"
              size="md"
              icon={<ArrowRight size={15} color={palette.foreground} />}
              onPress={() => open("/uygulama-indir")}
            />
          </View>
        </View>

        <Divider />

        <View style={styles.qrRow}>
          <View
            style={[
              styles.iconBadge,
              { backgroundColor: palette.accent, borderColor: palette.border },
            ]}
          >
            <KeyRound size={20} color={palette.accentForeground} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Txt size={13.5} weight="semibold" style={{ flex: 1 }}>
                Eşleştirme
              </Txt>
              <Badge label={user ? "Hazır" : "Giriş gerekir"} tone={user ? "success" : "neutral"} />
            </View>
            <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
              {user
                ? `Bu hesap (${user.username ?? user.name}) TV'ye aktarılabilir. TV'deki kodu gir ya da QR'ı telefonunla okut.`
                : "TV'yi bağlamadan önce bu telefondan giriş yapman gerekir. Giriş yaptıktan sonra TV'deki kodu tekrar dene."}
            </Txt>
            <View style={{ flexDirection: "row", gap: space.sm, marginTop: space.sm }}>
              <Button
                label={user ? "Eşleştirme sayfası" : "Giriş yap"}
                onPress={() => (user ? open("/esle") : router.push("/giris"))}
              />
              <Button label="İndirme" variant="outline" onPress={() => open("/uygulama-indir")} />
            </View>
          </View>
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
          <ShieldCheck size={15} color={palette.mikan} />
          <Txt size={13} weight="semibold">
            Güvenlik
          </Txt>
        </View>
        <Txt size={11.5} tone="muted" style={{ lineHeight: 18 }}>
          Eşleştirme anahtarı tek kullanımlıktır ve 10 dakikada dolar. Onayladığında TV, bu
          telefondaki oturumla giriş yapar; şifren TV'ye hiç girmez. İstediğin an Ayarlar → Açık
          oturumlar bölümünden TV oturumunu kapatabilirsin.
        </Txt>
        <Button
          label="Açık oturumları yönet"
          variant="outline"
          onPress={() => router.push("/ayarlar")}
        />
      </Card>

      <Txt size={10.5} tone="muted" align="center">
        {downloadUrl} · İndirme künyesi sitedekiyle aynı kaynaktan gelir.
      </Txt>
    </Page>
  );
}

const styles = StyleSheet.create({
  qrRow: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md },
  qrFrame: {
    backgroundColor: "#ffffff",
    borderRadius: radius.field,
    padding: 6,
    overflow: "hidden",
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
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
