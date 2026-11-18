import Constants from "expo-constants";
import React, { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { api, ApiError } from "../src/api";
import { AppHeader } from "../src/header";
import { Page } from "../src/page";
import { usePalette } from "../src/state";
import { radius, space } from "../src/theme";
import { Button, Card, Field, Txt } from "../src/ui";

/**
 * Hata bildir — web'deki `/hata-bildir` formunun native karşılığı.
 * Aynı `POST /api/bug-reports` ucu; anonim gönderim de kabul edilir.
 */
export default function BugReportScreen() {
  const palette = usePalette();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (title.trim().length < 4 || description.trim().length < 10) {
      Alert.alert("Hata bildir", "Başlık en az 4, açıklama en az 10 karakter olmalı.");
      return;
    }
    setSending(true);
    try {
      await api("/api/bug-reports", {
        method: "POST",
        body: {
          title: title.trim(),
          description: description.trim(),
          pageUrl: "serialanime://app",
          appVersion: Constants.expoConfig?.version ?? null,
        },
      });
      setSent(true);
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 429
          ? "Çok sık bildirim gönderdin. Biraz sonra tekrar dene."
          : "Bildirim gönderilemedi. Bağlantını kontrol et.";
      Alert.alert("Hata bildir", message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Page header={<AppHeader title="Hata bildir" subtitle="Geri bildirimin ekibe ulaşır" back />}>
      {sent ? (
        <Card style={{ gap: space.md, alignItems: "center", paddingVertical: space.xl }}>
          <Txt weight="semibold" size={16} align="center">
            Bildirimin alındı
          </Txt>
          <Txt tone="muted" size={13} align="center">
            Ekibimiz inceleyip düzeltecek. Tekrar teşekkürler.
          </Txt>
          <Button
            label="Yeni bildirim"
            variant="outline"
            onPress={() => {
              setSent(false);
              setTitle("");
              setDescription("");
            }}
          />
        </Card>
      ) : (
        <>
          <Card style={{ gap: space.lg }}>
            <Field label="Başlık" value={title} onChangeText={setTitle} placeholder="Kısa bir özet" maxLength={120} />
            <Field
              label="Açıklama"
              value={description}
              onChangeText={setDescription}
              placeholder="Ne oldu, ne bekliyordun? Mümkünse adım adım yaz."
              multiline
              maxLength={2000}
            />
            <Button label="Gönder" loading={sending} onPress={submit} full />
          </Card>
          <View style={styles.note}>
            <Txt size={12} tone="muted">
              Giriş yapmışsan bildirim hesabına bağlanır; yapmamışsan anonim kaydedilir. Ekran görüntüsü
              eklemek için site üzerindeki formu kullanabilirsin.
            </Txt>
          </View>
        </>
      )}
      <View style={[styles.rule, { backgroundColor: palette.border }]} />
    </Page>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: space.xs, marginTop: -space.sm },
  rule: { height: StyleSheet.hairlineWidth, borderRadius: radius.sm, marginTop: space.sm },
});
