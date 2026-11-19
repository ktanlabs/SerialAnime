import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SvgUri } from "react-native-svg";
import { Check, QrCode, RefreshCw, ShieldCheck } from "lucide-react-native";
import { errorMessage, getBaseUrl, pairStart, pairToken, setSessionToken } from "./api";
import { usePalette, useSession } from "./state";
import { font, space } from "./theme";
import { Pressable } from "./tv-kit";

/**
 * TV'nin ilk ekranı: telefonla eşleştirme.
 *
 * Oturum yokken TV tek kullanımlık bir QR ve 6 haneli kod gösterir. Onay geldiğinde oturum
 * anahtarı bu cihaza devredilir; şifre TV'ye hiç girmez. Kod 10 dakikada dolar ve kendiliğinden
 * yenilenir — kullanıcı boş ekranda kalmaz.
 */
export function TvPairingScreen() {
  const palette = usePalette();
  const { refresh } = useSession();
  const { width } = useWindowDimensions();
  const wide = width >= 960;

  const [pairing, setPairing] = useState<{
    secret: string;
    userCode: string;
    expiresAt: string;
  } | null>(null);
  const [phase, setPhase] = useState<"starting" | "ready" | "approved" | "error">("starting");
  const [remaining, setRemaining] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const secretRef = useRef<string | null>(null);
  const busyRef = useRef(false);

  const begin = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPhase("starting");
    setMessage(null);
    setPairing(null);
    secretRef.current = null;
    try {
      const started = await pairStart();
      setPairing(started);
      secretRef.current = started.secret;
      setRemaining(
        Math.max(0, Math.round((new Date(started.expiresAt).getTime() - Date.now()) / 1000)),
      );
      setPhase("ready");
    } catch (error) {
      setMessage(errorMessage(error));
      setPhase("error");
    } finally {
      busyRef.current = false;
    }
  }, []);

  useEffect(() => {
    void begin();
  }, [begin]);

  // Geri sayım.
  useEffect(() => {
    if (!pairing) return;
    const timer = setInterval(() => {
      setRemaining(
        Math.max(0, Math.round((new Date(pairing.expiresAt).getTime() - Date.now()) / 1000)),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [pairing]);

  /*
   * Onay yoklaması.
   *
   * `/api/pair/status` web TV için oturum ÇEREZİ yazar ve kaydı tüketir; native cihazda çerez
   * olmadığı için burada `/api/pair/token` sorulur: onaylanana kadar "pending" döner, onaylanınca
   * oturum anahtarını bir kez verir. Böylece onay geldiği ilk turda TV giriş yapar.
   */
  useEffect(() => {
    if (phase !== "ready" || !pairing) return;
    let alive = true;
    const timer = setInterval(async () => {
      const secret = secretRef.current;
      if (!secret || !alive) return;
      try {
        const token = await pairToken(secret);
        if (!alive) return;
        setPhase("approved");
        clearInterval(timer);
        await setSessionToken(token);
        await refresh();
      } catch (error) {
        if (!alive) return;
        const code = (error as { code?: string })?.code;
        if (code === "expired") {
          clearInterval(timer);
          void begin();
        }
        // "pending": onay henüz gelmedi, beklemeye devam.
      }
    }, 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [begin, pairing, phase, refresh]);

  /* Kodun süresi dolduğunda kendiliğinden yeni kod üretilir (kullanıcı boş ekranda kalmaz). */
  useEffect(() => {
    if (phase !== "ready" || !pairing || remaining > 0) return;
    void begin();
  }, [begin, pairing, phase, remaining]);

  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, "0");
  const qrUrl = pairing
    ? `${getBaseUrl()}/api/tv/qr?path=${encodeURIComponent(`/esle/${pairing.secret}`)}`
    : null;

  return (
    <View style={[styles.pairRoot, { backgroundColor: palette.background }]}>
      <LinearGradient
        colors={["#101823", "#070a0e", "#050608"]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.pairContent, !wide && { flexDirection: "column", gap: space.xxl }]}>
        <View style={styles.pairLeft}>
          <Image
            source={require("../assets/logo.png")}
            style={styles.pairLogo}
            contentFit="contain"
          />
          <Text style={styles.pairKicker}>SERIALANIME · TELEVİZYON</Text>
          <Text style={styles.pairTitle}>Telefonunla bağlan</Text>
          <Text style={styles.pairText}>
            TV bu cihaza özel bir anahtar üretir. Telefonundan QR&apos;ı okut ya da kodu gir;
            onayladığında TV senin oturumunla giriş yapar. Şifren TV&apos;ye hiç girmez.
          </Text>

          <View style={styles.pairSteps}>
            <PairStep
              index={1}
              title="Telefonunda SerialAnime'i aç"
              text="serialanime.us.ci adresine gir ve hesabınla giriş yap."
            />
            <PairStep
              index={2}
              title="Kamerayı QR'a tut"
              text="Kamera açılmıyorsa ekrandaki 6 haneli kodu yaz."
            />
            <PairStep
              index={3}
              title="Onayla"
              text="TV birkaç saniye içinde kendiliğinden açılır; kaldığın yerden devam eder."
            />
          </View>

          <View style={styles.pairSecurity}>
            <ShieldCheck size={16} color="rgba(255,255,255,0.55)" />
            <Text style={styles.pairSecurityText}>
              Anahtar tek kullanımlıktır, 10 dakikada dolar. İstediğin zaman Ayarlar → Açık
              oturumlar bölümünden TV oturumunu kapatabilirsin.
            </Text>
          </View>
        </View>

        <View style={styles.pairCard}>
          <View style={styles.pairCardHead}>
            <QrCode size={18} color={palette.primary} />
            <Text style={styles.pairCardTitle}>Telefonla giriş</Text>
          </View>

          {phase === "starting" ? (
            <View style={styles.qrBox}>
              <ActivityIndicator color="#0b1220" />
              <Text style={styles.qrBoxText}>Kod hazırlanıyor…</Text>
            </View>
          ) : phase === "approved" ? (
            <View style={[styles.qrBox, { gap: space.md }]}>
              <Check size={44} color="#16a34a" />
              <Text style={styles.qrBoxText}>Giriş yapıldı</Text>
              <Text style={[styles.qrBoxText, { fontFamily: font.regular, fontSize: 13 }]}>
                Kütüphanen yükleniyor…
              </Text>
            </View>
          ) : phase === "error" ? (
            <View style={[styles.qrBox, { gap: space.md }]}>
              <Text style={styles.qrBoxText}>Eşleştirme başlatılamadı</Text>
              <Text
                style={[
                  styles.qrBoxText,
                  { fontFamily: font.regular, fontSize: 12.5, textAlign: "center" },
                ]}
              >
                {message ?? "Sunucuya ulaşılamadı."}
              </Text>
              <Pressable
                onPress={() => void begin()}
                style={({ pressed }) => [styles.qrRetry, pressed && { opacity: 0.8 }]}
                hasTVPreferredFocus
              >
                <RefreshCw size={15} color="#0b1220" />
                <Text style={styles.qrRetryText}>Tekrar dene</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.qrFrame}>
                {qrUrl ? (
                  <SvgUri uri={qrUrl} width={228} height={228} onError={() => undefined} />
                ) : (
                  <View style={{ width: 228, height: 228 }} />
                )}
              </View>

              <Text style={styles.codeLabel}>QR okutamıyorsan kodu yaz</Text>
              <Text style={styles.codeValue}>{pairing?.userCode ?? "······"}</Text>

              <View style={styles.pairCardFoot}>
                <Text style={remaining > 0 ? styles.countdown : styles.countdownEmpty}>
                  {remaining > 0 ? `${minutes}:${seconds} geçerli` : "Süre doldu"}
                </Text>
                <Pressable
                  onPress={() => void begin()}
                  hasTVPreferredFocus={remaining === 0}
                  style={({ pressed }) => [styles.qrSmallButton, pressed && { opacity: 0.75 }]}
                >
                  <RefreshCw size={13} color="rgba(255,255,255,0.8)" />
                  <Text style={styles.qrSmallText}>Yeni kod</Text>
                </Pressable>
              </View>

              <Text style={styles.waiting}>Onay bekleniyor…</Text>
            </>
          )}
        </View>
      </View>

      <Text style={styles.pairFooter}>{getBaseUrl().replace(/^https?:\/\//, "")}/esle</Text>
    </View>
  );
}

function PairStep({ index, title, text }: { index: number; title: string; text: string }) {
  return (
    <View style={styles.pairStep}>
      <View style={styles.pairStepIndex}>
        <Text style={styles.pairStepIndexText}>{index}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.pairStepTitle}>{title}</Text>
        <Text style={styles.pairStepText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pairRoot: { flex: 1, paddingHorizontal: 72, paddingVertical: 48, justifyContent: "center" },
  pairContent: { flexDirection: "row", alignItems: "center", gap: 64 },
  pairLeft: { flex: 1, gap: space.md },
  pairLogo: { width: 64, height: 64, borderRadius: 16 },
  pairKicker: {
    color: "rgba(255,255,255,0.45)",
    fontFamily: font.semibold,
    fontSize: 11.5,
    letterSpacing: 2.2,
    marginTop: space.sm,
  },
  pairTitle: { color: "#ffffff", fontFamily: font.bold, fontSize: 46, letterSpacing: -1.6 },
  pairText: {
    color: "rgba(255,255,255,0.62)",
    fontFamily: font.regular,
    fontSize: 16,
    lineHeight: 25,
    maxWidth: 560,
  },
  pairSteps: { gap: space.md, marginTop: space.sm },
  pairStep: { flexDirection: "row", gap: space.md, alignItems: "flex-start" },
  pairStepIndex: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  pairStepIndexText: { color: "#ffffff", fontFamily: font.semibold, fontSize: 12.5 },
  pairStepTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 15 },
  pairStepText: {
    color: "rgba(255,255,255,0.5)",
    fontFamily: font.regular,
    fontSize: 13.5,
    lineHeight: 20,
    maxWidth: 480,
  },
  pairSecurity: {
    flexDirection: "row",
    gap: space.sm,
    alignItems: "flex-start",
    marginTop: space.md,
    maxWidth: 560,
  },
  pairSecurityText: {
    color: "rgba(255,255,255,0.42)",
    fontFamily: font.regular,
    fontSize: 12.5,
    lineHeight: 19,
    flex: 1,
  },
  pairCard: {
    width: 380,
    borderRadius: 24,
    padding: space.xl,
    gap: space.md,
    backgroundColor: "rgba(255,255,255,0.045)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  pairCardHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  pairCardTitle: { color: "#ffffff", fontFamily: font.semibold, fontSize: 15 },
  qrBox: {
    height: 268,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  qrBoxText: { color: "#0b1220", fontFamily: font.semibold, fontSize: 14 },
  qrFrame: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: space.md,
    alignItems: "center",
  },
  qrRetry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 40,
    paddingHorizontal: space.lg,
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  qrRetryText: { color: "#0b1220", fontFamily: font.semibold, fontSize: 13 },
  codeLabel: {
    color: "rgba(255,255,255,0.42)",
    fontFamily: font.medium,
    fontSize: 11.5,
    textAlign: "center",
    letterSpacing: 0.3,
  },
  codeValue: {
    color: "#ffffff",
    fontFamily: font.bold,
    fontSize: 34,
    letterSpacing: 9,
    textAlign: "center",
    marginTop: -space.xs,
  },
  pairCardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  countdown: { color: "rgba(255,255,255,0.6)", fontFamily: font.medium, fontSize: 12.5 },
  countdownEmpty: { color: "#f5b942", fontFamily: font.semibold, fontSize: 12.5 },
  qrSmallButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  qrSmallText: { color: "rgba(255,255,255,0.8)", fontFamily: font.medium, fontSize: 12 },
  waiting: {
    color: "rgba(255,255,255,0.35)",
    fontFamily: font.regular,
    fontSize: 12,
    textAlign: "center",
  },
  pairFooter: {
    position: "absolute",
    bottom: 28,
    right: 40,
    color: "rgba(255,255,255,0.28)",
    fontFamily: font.medium,
    fontSize: 12,
    letterSpacing: 0.6,
  },
});
