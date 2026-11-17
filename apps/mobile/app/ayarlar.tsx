import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ArrowLeft, Check, ExternalLink, Server, Snowflake, Trash2 } from "lucide-react-native";
import React, { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, errorMessage, getBaseUrl, setBaseUrl } from "../src/api";
import { Page } from "../src/page";
import { usePalette, useSession, useTheme, useToast } from "../src/state";
import { font, radius, space } from "../src/theme";
import { AppSheet, Button, Card, Chip, Divider, Field, Touch, Txt } from "../src/ui";

const THEMES = [
  { id: "system", label: "Sistem" },
  { id: "light", label: "Açık" },
  { id: "dark", label: "Koyu" },
  { id: "amoled", label: "AMOLED" },
] as const;

/** Ayarlar: görünüm, güvenlik, hesap ve sunucu. Web'deki ayarların native karşılığı. */
export default function SettingsScreen() {
  const router = useRouter();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { preference, setPreference } = useTheme();
  const { user, safeMode, setSafeMode, signOut, refresh, status } = useSession();
  const { toast } = useToast();

  const [server, setServer] = useState(getBaseUrl());
  const [sheet, setSheet] = useState<"none" | "freeze" | "delete">("none");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const openWeb = (path: string) => {
    void WebBrowser.openBrowserAsync(`${getBaseUrl()}${path}`).catch(() => undefined);
  };

  const toggleFreeze = async (frozen: boolean) => {
    setBusy(true);
    try {
      await api("/api/account/freeze", { method: "POST", body: { frozen } });
      await refresh(true);
      setSheet("none");
      toast(frozen ? "Hesabın donduruldu" : "Hesabın yeniden açıldı");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    setBusy(true);
    try {
      await api("/api/account/delete", { method: "POST", body: { confirmation: confirm } });
      await signOut();
      toast("Hesabın silindi");
      router.replace("/(tabs)");
    } catch (error) {
      toast(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      header={
        <View style={[styles.header, { paddingHorizontal: space.lg }]}>
          <Touch onPress={() => router.back()} accessibilityLabel="Geri">
            <View style={styles.backButton}>
              <ArrowLeft size={18} color={palette.foreground} />
            </View>
          </Touch>
          <Txt weight="bold" size={17}>
            Ayarlar
          </Txt>
        </View>
      }
    >
      <View style={{ gap: space.md }}>
        <Txt weight="semibold" size={13} tone="muted">
          GÖRÜNÜM
        </Txt>
        <Card style={{ gap: space.md }}>
          <Txt size={13}>Tema</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {THEMES.map((entry) => (
              <Chip
                key={entry.id}
                label={entry.label}
                active={preference === entry.id}
                onPress={() => setPreference(entry.id)}
              />
            ))}
          </View>
          <Divider />
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt size={13.5} weight="medium">
                Safe Mode
              </Txt>
              <Txt size={11.5} tone="muted">
                Ecchi türündeki başlıkları tüm listelerde gizler.
              </Txt>
            </View>
            <Switch
              value={safeMode}
              onValueChange={setSafeMode}
              trackColor={{ true: palette.primary, false: palette.surface3 }}
              thumbColor={palette.card}
            />
          </View>
        </Card>
      </View>

      <View style={{ gap: space.md }}>
        <Txt weight="semibold" size={13} tone="muted">
          HESAP
        </Txt>
        <Card padded={false}>
          <Touch
            onPress={() => (status === "auth" ? setSheet("freeze") : router.push("/giris"))}
            scaleOnPress={false}
          >
            <View style={styles.menuRow}>
              <Snowflake size={17} color={palette.mutedForeground} />
              <View style={{ flex: 1 }}>
                <Txt size={13.5} weight="medium">
                  {user?.frozen ? "Hesabı geri aç" : "Hesabı dondur"}
                </Txt>
                <Txt size={11.5} tone="muted">
                  Profilin ve listelerin gizlenir; verilerin silinmez.
                </Txt>
              </View>
            </View>
          </Touch>
          <Divider />
          <Touch
            onPress={() => (status === "auth" ? setSheet("delete") : router.push("/giris"))}
            scaleOnPress={false}
          >
            <View style={styles.menuRow}>
              <Trash2 size={17} color={palette.destructive} />
              <View style={{ flex: 1 }}>
                <Txt size={13.5} weight="medium" style={{ color: palette.destructive }}>
                  Hesabı sil
                </Txt>
                <Txt size={11.5} tone="muted">
                  Geri alınamaz: gönderiler, mesajlar ve kayıtlar silinir.
                </Txt>
              </View>
            </View>
          </Touch>
        </Card>
      </View>

      <View style={{ gap: space.md }}>
        <Txt weight="semibold" size={13} tone="muted">
          SUNUCU
        </Txt>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Server size={15} color={palette.mutedForeground} />
            <Txt size={12.5} tone="muted">
              Uygulama sitenin API'sine bağlanır.
            </Txt>
          </View>
          <Field label="Sunucu adresi" value={server} onChangeText={setServer} autoCapitalize="none" />
          <Button
            label="Kaydet"
            variant="outline"
            onPress={async () => {
              const next = await setBaseUrl(server);
              setServer(next);
              toast("Sunucu adresi güncellendi. Yeniden giriş gerekebilir.");
            }}
          />
        </Card>
      </View>

      <View style={{ gap: space.md }}>
        <Txt weight="semibold" size={13} tone="muted">
          YASAL
        </Txt>
        <Card padded={false}>
          {[
            { label: "Kullanım Şartları", path: "/sartlar" },
            { label: "Gizlilik Politikası", path: "/gizlilik" },
            { label: "Topluluk Kuralları", path: "/topluluk-kurallari" },
          ].map((entry, index) => (
            <View key={entry.path}>
              {index > 0 ? <Divider /> : null}
              <Touch onPress={() => openWeb(entry.path)} scaleOnPress={false}>
                <View style={styles.menuRow}>
                  <Txt size={13.5} style={{ flex: 1 }}>
                    {entry.label}
                  </Txt>
                  <ExternalLink size={15} color={palette.mutedForeground} />
                </View>
              </Touch>
            </View>
          ))}
        </Card>
      </View>

      {status === "auth" ? (
        <Button label="Çıkış yap" variant="danger" onPress={() => void signOut()} full />
      ) : null}

      <Txt size={11} tone="muted" align="center" style={{ marginBottom: insets.bottom }}>
        SerialAnime · Android {getBaseUrl().replace(/^https?:\/\//, "")}
      </Txt>

      <AppSheet
        visible={sheet === "freeze"}
        onClose={() => setSheet("none")}
        title={user?.frozen ? "Hesabı geri aç" : "Hesabı dondur"}
      >
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            {user?.frozen
              ? "Hesabın yeniden açılacak; listelerin ve geçmişin olduğu gibi kalır."
              : "Dondurulmuş hesapta profil ve listeler gizlenir, oturum açık kalır ama içerik gösterilmez. İstediğin an tek dokunuşla geri açabilirsin."}
          </Txt>
          <Button
            label={user?.frozen ? "Geri aç" : "Dondur"}
            onPress={() => toggleFreeze(!user?.frozen)}
            loading={busy}
            full
          />
        </View>
      </AppSheet>

      <AppSheet visible={sheet === "delete"} onClose={() => setSheet("none")} title="Hesabı sil">
        <View style={{ gap: space.md, paddingBottom: space.lg }}>
          <Txt size={13} tone="muted" style={{ lineHeight: 20 }}>
            Bu işlem geri alınamaz. Onaylamak için aşağıya <Txt weight="bold" size={13}>HESABIMI SIL</Txt> yaz.
          </Txt>
          <Field label="Onay" value={confirm} onChangeText={setConfirm} placeholder="HESABIMI SIL" />
          <Button
            label="Hesabımı kalıcı olarak sil"
            variant="danger"
            onPress={deleteAccount}
            loading={busy}
            disabled={confirm.trim() !== "HESABIMI SIL"}
            full
          />
        </View>
      </AppSheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radius.field,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 54,
  },
});
