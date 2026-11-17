import AsyncStorage from "@react-native-async-storage/async-storage";
import { RefreshCw } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSession } from "./state";
import { font, radius, space } from "./theme";
import { Button, Txt } from "./ui";
import { usePalette } from "./state";

const ACK_KEY = "sa_release_ack";

/**
 * Zorunlu güncelleme ekranı.
 *
 * Web'deki `UpdatePrompt` ile aynı kural: yayın kimliği (`releaseId`) bu cihazda görülmemişse
 * kapatılamayan bir katman açılır. "Güncelle" uygulamayı yeniden başlatır ve önbelleği temizler;
 * artık sunucudan taze veri gelir. İlk açılışta mevcut yayın "görüldü" sayılır (yeni kullanıcı
 * boşuna ekranla karşılaşmaz); sonraki yayınlar duyurulur.
 */
export function UpdateGate() {
  const palette = usePalette();
  const { bootstrap, refresh, status } = useSession();
  const [pending, setPending] = useState<{ releaseId: number; label: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const checked = useRef(false);

  const check = useCallback(async () => {
    const release = bootstrap?.release;
    if (!release) return;
    const ackRaw = await AsyncStorage.getItem(ACK_KEY).catch(() => null);
    const ack = ackRaw === null ? null : Number(ackRaw);

    if (ack === null) {
      // İlk ziyaret: mevcut yayın taban kabul edilir.
      await AsyncStorage.setItem(ACK_KEY, String(release.releaseId ?? 0)).catch(() => undefined);
      return;
    }
    if (release.releaseId !== null && release.releaseId > ack) {
      setPending({ releaseId: release.releaseId, label: release.label });
    }
  }, [bootstrap?.release]);

  useEffect(() => {
    void check();
    const timer = setInterval(() => {
      void refresh(true).then(check);
    }, 60_000);
    return () => clearInterval(timer);
  }, [check, refresh]);

  if (!pending || status !== "auth") return null;

  const apply = async () => {
    setBusy(true);
    await AsyncStorage.setItem(ACK_KEY, String(pending.releaseId)).catch(() => undefined);
    await refresh(true);
    // Görseller/veriler yeniden çekilsin: tam yeniden yükleme.
    setTimeout(() => {
      setPending(null);
      setBusy(false);
    }, 400);
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: palette.background }]}>
      <View style={styles.inner}>
        <View style={[styles.mark, { backgroundColor: palette.accent }]}>
          <RefreshCw size={26} color={palette.accentForeground} strokeWidth={2.2} />
        </View>
        <Txt weight="bold" size={26} align="center" style={{ letterSpacing: -0.7 }}>
          Güncelleme geldi
        </Txt>
        <Txt tone="muted" align="center" size={14.5}>
          {pending.label} yayınlandı. Devam etmek için uygulamayı güncelle.
        </Txt>
        <Button
          label="Güncelle"
          onPress={apply}
          loading={busy}
          size="lg"
          full
          style={{ marginTop: space.md }}
        />
        <Txt tone="muted" align="center" size={11.5}>
          Bu ekran, yeni sürüm yüklenene kadar kapatılamaz.
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 50, alignItems: "center", justifyContent: "center", padding: space.xl },
  inner: { width: "100%", maxWidth: 420, gap: space.md, alignItems: "center" },
  mark: {
    width: 62,
    height: 62,
    borderRadius: radius.sheet,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.sm,
  },
});
