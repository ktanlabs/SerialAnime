import { useRouter } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { errorMessage, getToken, signUpWithPassword } from "../src/api";
import { usePalette, useSession, useToast } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Card, Field, Touch, Txt } from "../src/ui";

/**
 * Kayıt. Doğum tarihi sunucuda 13+ kuralı için ZORUNLUDUR; şifre sızıntı denetiminden geçer
 * (haveibeenpwned) ve e-posta doğrulaması istenir. Kurallar web ile birebir aynıdır.
 */
export default function SignUpScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { refresh } = useSession();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (name.trim().length < 2) return setError("Görünen ad en az 2 karakter olmalı.");
    if (!/^[a-z0-9_]{3,24}$/.test(username.trim().toLowerCase()))
      return setError("Kullanıcı adı 3-24 karakter, yalnızca küçük harf, sayı ve _ olabilir.");
    if (!email.includes("@")) return setError("Geçerli bir e-posta gir.");
    if (password.length < 10) return setError("Şifre en az 10 karakter olmalı.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate))
      return setError("Doğum tarihi YYYY-AA-GG biçiminde olmalı (ör. 2004-07-19).");

    setBusy(true);
    try {
      await signUpWithPassword({
        email,
        password,
        name,
        username: username.trim().toLowerCase(),
        birthDate,
      });
      await refresh();
      /*
       * E-posta doğrulaması zorunlu: oturum açılmadıysa kullanıcı doğrulama bekliyor demektir.
       * Doğrudan ana sayfaya göndermek "giriş yapmamış ama içeride" bir durum yaratıyordu.
       */
      if (getToken()) {
        toast("Hesabın hazır. Hoş geldin.");
        router.replace("/(tabs)");
      } else {
        toast("Doğrulama e-postası gönderildi. Bağlantıya dokunduktan sonra giriş yap.");
        router.replace("/giris");
      }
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
        <View style={{ gap: space.sm }}>
          <Txt weight="bold" size={26} style={{ letterSpacing: -0.8 }}>
            Hesap aç
          </Txt>
          <Txt tone="muted" size={13.5}>
            Ücretsiz. İzleme geçmişin tüm cihazlarda senkron kalır.
          </Txt>
        </View>

        <Field
          label="Görünen ad"
          value={name}
          onChangeText={setName}
          placeholder="Eren"
          autoCapitalize="words"
        />
        <Field
          label="Kullanıcı adı"
          value={username}
          onChangeText={(next) => setUsername(next.toLowerCase())}
          placeholder="eren_ktn"
          autoCapitalize="none"
          hint="Profil adresin: serialanime/u/kullanici-adi"
        />
        <Field
          label="E-posta"
          value={email}
          onChangeText={setEmail}
          placeholder="ornek@eposta.com"
          keyboardType="email-address"
        />
        <Field
          label="Şifre"
          value={password}
          onChangeText={setPassword}
          placeholder="En az 10 karakter"
          secure
        />
        <Field
          label="Doğum tarihi"
          value={birthDate}
          onChangeText={setBirthDate}
          placeholder="2004-07-19"
          keyboardType="numbers-and-punctuation"
          hint="18+ içerik yalnızca yaşı uygun hesaplara açılır; tarih sonradan değiştirilemez."
        />

        {error ? (
          <Card style={{ borderColor: palette.destructive }}>
            <Txt size={12.5} tone="danger">
              {error}
            </Txt>
          </Card>
        ) : null}

        <Button label="Hesabı oluştur" onPress={submit} loading={busy} size="lg" full />

        <Touch onPress={() => router.replace("/giris")} scaleOnPress={false}>
          <Txt align="center" size={13.5} tone="muted">
            Zaten hesabın var mı?{" "}
            <Txt size={13.5} weight="semibold" tone="primary">
              Giriş yap
            </Txt>
          </Txt>
        </Touch>

        <Card style={{ padding: space.md, borderRadius: radius.card }}>
          <Txt size={11.5} tone="muted" style={{ lineHeight: 17 }}>
            Devam ederek Kullanım Şartları ve Gizlilik Politikası’nı kabul edersin. Hesabını
            istediğin zaman dondurabilir ya da silebilirsin.
          </Txt>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
