import { Download, ShieldCheck, Sparkles } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, ScrollView, StyleSheet, View } from "react-native";
import {
  checkForUpdate,
  downloadApk,
  installApk,
  installedVersionCode,
  installedVersionName,
  openInstallPermissionSettings,
  releasePageUrl,
  supportsInAppInstall,
  type ReleaseInfo,
} from "./updater";
import { usePalette } from "./state";
import { radius, space } from "./theme";
import { Button, Txt, Touch } from "./ui";

/**
 * Uygulama içi güncelleme kapısı.
 *
 * Açılışta ve uygulama öne geldiğinde `/api/app/update` okunur; yayınlanan sürümün `versionCode`
 * değeri kurulu sürümden büyükse bu katman açılır. "Güncelle" APK'yı indirir ve Android'in sistem
 * kurulum ekranına verir (yan yüklemede kurulumu onaylayan son adım kullanıcıda kalır). Kurulum
 * bitince uygulama yeni sürümle açılır; karşılaştırma tuttuğu için ekran bir daha çıkmaz.
 *
 * Zorunlu eşik (`mandatoryBelowVersionCode`) altındaki kurulumlarda "Sonra" görünmez.
 */

const RECHECK_INTERVAL_MS = 5 * 60_000;

type Phase = "checking" | "idle" | "available" | "downloading" | "installing" | "error";

export function UpdateGate() {
  const palette = usePalette();

  const [phase, setPhase] = useState<Phase>("checking");
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [mandatory, setMandatory] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [installedLabel, setInstalledLabel] = useState(
    `${installedVersionName()} (${installedVersionCode()})`,
  );

  /** "Sonra"ya basılan sürüm: aynı oturumda tekrar sorulmaz. */
  const dismissedRef = useRef<number | null>(null);
  const lastCheckRef = useRef(0);
  const busyRef = useRef(false);

  const check = useCallback(async (force = false) => {
    if (busyRef.current) return;
    const now = Date.now();
    if (!force && now - lastCheckRef.current < RECHECK_INTERVAL_MS) return;
    lastCheckRef.current = now;

    const result = await checkForUpdate();
    setInstalledLabel(`${installedVersionName()} (${result.installedCode})`);

    if (!result.available || !result.latest) {
      setPhase("idle");
      setRelease(null);
      return;
    }
    if (dismissedRef.current === result.latest.versionCode && !result.mandatory) {
      setPhase("idle");
      return;
    }
    setRelease(result.latest);
    setMandatory(result.mandatory);
    setError(null);
    setPhase("available");
  }, []);

  useEffect(() => {
    void check(true);
    const timer = setInterval(() => void check(), RECHECK_INTERVAL_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [check]);

  const start = useCallback(async () => {
    if (!release) return;
    busyRef.current = true;
    setPhase("downloading");
    setProgress(0);
    setError(null);
    try {
      const fileUri = await downloadApk(release, setProgress);
      setPhase("installing");
      await installApk(fileUri);
      // Kurulum ekranı kapandığında buradayız: kurulduysa sürüm eşitlenir, kurulmadıysa hatırlatılır.
      await check(true);
    } catch {
      setError(
        "İndirme tamamlanamadı. Bağlantını kontrol edip yeniden dene; istersen tarayıcıdan indirebilirsin.",
      );
      setPhase("error");
    } finally {
      busyRef.current = false;
    }
  }, [check, release]);

  const dismiss = useCallback(() => {
    dismissedRef.current = release?.versionCode ?? null;
    setPhase("idle");
  }, [release]);

  if (phase === "checking" || phase === "idle" || !release) return null;

  /* iOS'ta uygulama kendini güncelleyemez: buton indirme sayfasını açar. */
  const canInstall = supportsInAppInstall;
  const percent = progress === null ? null : Math.round(progress * 100);
  const sizeLabel = release.sizeBytes
    ? `${Math.round(release.sizeBytes / (1024 * 1024))} MB`
    : null;
  const downloading = phase === "downloading";

  return (
    <View style={[styles.wrap, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.header}>
            <View style={[styles.mark, { backgroundColor: palette.accent }]}>
              <Download size={24} color={palette.accentForeground} strokeWidth={2.2} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="bold" size={22} style={{ letterSpacing: -0.6 }}>
                Yeni sürüm hazır
              </Txt>
              <Txt tone="muted" size={13}>
                SerialAnime {release.versionName}
                {sizeLabel ? ` · ${sizeLabel}` : ""}
              </Txt>
            </View>
          </View>

          <View style={[styles.versionRow, { backgroundColor: palette.muted }]}>
            <Txt size={12.5} weight="medium" tone="muted">
              {installedLabel}
            </Txt>
            <Txt size={12.5} weight="semibold" style={{ color: palette.primary }}>
              → {release.versionName}
            </Txt>
          </View>

          {release.notes.length ? (
            <View style={{ gap: space.xs }}>
              <Txt size={12} weight="semibold" tone="muted">
                YENİLİKLER
              </Txt>
              {release.notes.map((note) => (
                <View key={note} style={styles.noteRow}>
                  <Sparkles size={13} color={palette.primary} strokeWidth={2} />
                  <Txt size={13} style={{ flex: 1 }}>
                    {note}
                  </Txt>
                </View>
              ))}
            </View>
          ) : null}

          {downloading ? (
            <View style={{ gap: space.xs }}>
              <View style={[styles.track, { backgroundColor: palette.muted }]}>
                <View
                  style={[
                    styles.trackFill,
                    {
                      backgroundColor: palette.primary,
                      width: `${percent ?? 4}%`,
                    },
                  ]}
                />
              </View>
              <Txt size={12} tone="muted" align="center">
                {percent === null ? "İndiriliyor…" : `İndiriliyor… %${percent}`}
              </Txt>
            </View>
          ) : null}

          {phase === "installing" ? (
            <Txt size={12.5} tone="muted" align="center">
              Kurulum ekranı açıldı. “Kur”a dokunduğunda uygulama yeni sürümle yeniden başlar.
            </Txt>
          ) : null}

          {phase === "error" && error ? (
            <Txt size={12.5} style={{ color: palette.destructive }} align="center">
              {error}
            </Txt>
          ) : null}

          {canInstall ? (
            <Button
              label={
                downloading
                  ? percent === null || percent < 100
                    ? "İndiriliyor…"
                    : "Kurulum açılıyor…"
                  : phase === "installing"
                    ? "Kurulum ekranını aç"
                    : "Güncelle"
              }
              onPress={() => void start()}
              loading={downloading}
              size="lg"
              full
            />
          ) : (
            <Button
              label="İndirme sayfasını aç"
              onPress={() => void openBrowser(releasePageUrl())}
              size="lg"
              full
            />
          )}

          {!mandatory || !canInstall ? (
            <Button label="Sonra" variant="ghost" size="md" full onPress={dismiss} />
          ) : (
            <Txt size={11.5} tone="muted" align="center">
              Bu sürüm zorunlu: devam etmek için güncellemen gerekiyor.
            </Txt>
          )}

          <View style={styles.footerRow}>
            <ShieldCheck size={13} color={palette.mutedForeground} strokeWidth={1.8} />
            <Txt size={11.5} tone="muted" style={{ flex: 1 }}>
              {canInstall
                ? "Kurulumu Android onaylar; hesabın, listelerin ve kaldığın yer korunur."
                : "iPhone ve iPad'de kurulu sürüm uygulama içinden güncellenemez; yeni sürümü indirme sayfasından indirip yeniden imzalaman gerekir."}
            </Txt>
          </View>

          <View style={styles.linkRow}>
            {canInstall ? (
              <>
                <Touch onPress={() => void openInstallPermissionSettings()}>
                  <Txt size={11.5} weight="medium" style={{ color: palette.primary }}>
                    Kurulum izni
                  </Txt>
                </Touch>
                <Txt size={11.5} tone="muted">
                  ·
                </Txt>
              </>
            ) : null}
            <Touch onPress={() => void openBrowser(releasePageUrl())}>
              <Txt size={11.5} weight="medium" style={{ color: palette.primary }}>
                {canInstall
                  ? "Tarayıcıdan indir"
                  : releasePageUrl().replace(/^https?:\/\//, "")}
              </Txt>
            </Touch>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** Yedek indirme yolu: sistem tarayıcısında indirme sayfası. */
async function openBrowser(url: string): Promise<void> {
  const { Linking } = await import("react-native");
  await Linking.openURL(url).catch(() => undefined);
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 60 },
  scroll: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: space.lg,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    borderRadius: radius.sheet,
    borderWidth: 1,
    padding: space.lg,
    gap: space.md,
  },
  header: { flexDirection: "row", alignItems: "center", gap: space.sm },
  mark: {
    width: 48,
    height: 48,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
  },
  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: space.xs },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  trackFill: { height: 6, borderRadius: 3 },
  footerRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  linkRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs },
});
