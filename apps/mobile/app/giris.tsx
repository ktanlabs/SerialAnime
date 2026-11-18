import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { MailCheck } from "lucide-react-native";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError, errorMessage, getBaseUrl, resendVerification } from "../src/api";
import { usePalette, useSession, useToast } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Card, Field, Touch, Txt } from "../src/ui";

/**
 * Giriş — sitenin giriş ekranının native karşılığı.
 *
 * Sitedekiyle aynı uç nokta ve aynı kurallar: Better Auth e-posta/şifre girişi, bearer oturum.
 * Uygulamaya özel iki iyileştirme var:
 *  - E-posta doğrulanmamışsa hata mesajı bunu söyler ve doğrulama e-postasını yeniden gönderme
 *    düğmesi çıkar (sitede bu adım tarayıcıdaki akışa bağlıydı, uygulamada çıkmaz sokak oluyordu).
 *  - "Şifremi unuttum" sitedeki sıfırlama akışını açar: bağlantı e-postayla gelir, yeni şifre
 *    web'de belirlenir, uygulama aynı hesapla giriş yapar.
 */
export default function SignInScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { signIn } = useSession();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  const submit = async () => {
    setError(null);
    setNeedsVerification(false);

    const trimmed = email.trim();
    if (!trimmed.includes("@")) {
      setError("Geçerli bir e-posta adresi gir.");
      return;
    }
    if (password.length < 8) {
      setError("Şifreni gir (en az 8 karakter).");
      return;
    }

    setBusy(true);
    try {
      await signIn(trimmed, password);
      toast("Giriş yapıldı");
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)");
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "";
      if (code === "EMAIL_NOT_VERIFIED") setNeedsVerification(true);
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      await resendVerification(email.trim());
      toast("Doğrulama e-postası yeniden gönderildi.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1, backgroundColor: palette.background }}
    >
      <ScrollView
        contentContainerStyle={{
          padding: space.xl,
          paddingTop: insets.top + space.xxl,
          paddingBottom: insets.bottom + space.xxl,
          gap: space.lg,
        }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={{ alignItems: "center", gap: space.md, marginBottom: space.sm }}>
          <Image source={require("../assets/logo.png")} style={styles.logo} contentFit="contain" />
          <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
            Tekrar hoş geldin
          </Txt>
          <Txt tone="muted" align="center" size={13.5}>
            Listelerin, izleme geçmişin ve topluluk hesabın seni bekliyor.
          </Txt>
        </View>

        <Field
          label="E-posta"
          value={email}
          onChangeText={(next) => {
            setEmail(next);
            setNeedsVerification(false);
          }}
          placeholder="ornek@eposta.com"
          keyboardType="email-address"
          autoCapitalize="none"
          maxLength={254}
        />
        <Field
          label="Şifre"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secure
          onSubmit={submit}
          error={error}
        />

        {needsVerification ? (
          <Card style={{ gap: space.sm, borderColor: palette.mikan }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <MailCheck size={16} color={palette.mikan} />
              <Txt size={13} weight="semibold" style={{ flex: 1 }}>
                E-posta doğrulanmadı
              </Txt>
            </View>
            <Txt size={12} tone="muted" style={{ lineHeight: 18 }}>
              Gelen kutundaki bağlantıya dokun; ardından buradan tekrar giriş yap. Bağlantı
              gelmediyse yeniden gönderebilirsin.
            </Txt>
            <Button
              label="Doğrulama e-postasını yeniden gönder"
              variant="outline"
              loading={resending}
              onPress={resend}
            />
          </Card>
        ) : null}

        <Button label="Giriş yap" onPress={submit} loading={busy} size="lg" full />

        <Touch
          onPress={() =>
            void WebBrowser.openBrowserAsync(`${getBaseUrl()}/sifremi-unuttum`).catch(
              () => undefined,
            )
          }
          scaleOnPress={false}
        >
          <Txt align="center" size={12.5} weight="medium" tone="primary">
            Şifremi unuttum
          </Txt>
        </Touch>

        <Touch onPress={() => router.replace("/kayit")} scaleOnPress={false}>
          <Txt align="center" size={13.5} tone="muted">
            Hesabın yok mu?{" "}
            <Txt size={13.5} weight="semibold" tone="primary">
              Kayıt ol
            </Txt>
          </Txt>
        </Touch>

        <Touch onPress={() => router.back()} scaleOnPress={false} style={{ marginTop: space.sm }}>
          <Txt align="center" size={12.5} tone="muted">
            Şimdi değil
          </Txt>
        </Touch>

        <Txt align="center" size={10.5} tone="muted" style={{ marginTop: space.lg }}>
          Sunucu: {getBaseUrl()}
        </Txt>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: radius.sheet },
});
