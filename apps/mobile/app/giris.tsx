import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { errorMessage, getBaseUrl } from "../src/api";
import { usePalette, useSession } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Field, Touch, Txt } from "../src/ui";

/** Giriş — sitenin giriş ekranının native karşılığı (e-posta + şifre). */
export default function SignInScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { signIn } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!email.includes("@") || password.length < 8) {
      setError("E-posta ve en az 8 karakterlik şifre gir.");
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
      router.back();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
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
          onChangeText={setEmail}
          placeholder="ornek@eposta.com"
          keyboardType="email-address"
          autoCapitalize="none"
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

        <Button label="Giriş yap" onPress={submit} loading={busy} size="lg" full />

        <Touch onPress={() => router.replace("/kayit")} scaleOnPress={false}>
          <Txt align="center" size={13.5} tone="muted">
            Hesabın yok mu? <Txt size={13.5} weight="semibold" tone="primary">Kayıt ol</Txt>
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
