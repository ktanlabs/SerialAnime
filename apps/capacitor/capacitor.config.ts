import type { CapacitorConfig } from "@capacitor/cli";

/**
 * SerialAnime Capacitor kabuğu.
 *
 * Uygulama web sitesinin kendisini (https://serialanime.us.ci) bir WebView'de açar;
 * arayüz ve iş mantığı web tarafında kalır, native tarafta yalnızca eklentiler (splash,
 * durum çubuğu, klavye, haptics, bildirimler, ekran yönü) çalışır.
 *
 * `webDir` yalnızca çevrimdışı yedek sayfa için kullanılır; asıl içerik uzak adresten gelir.
 */
const config: CapacitorConfig = {
  appId: "com.serialanime.app",
  appName: "SerialAnime",
  webDir: "www",
  server: {
    url: "https://serialanime.us.ci?_cap=1",
    cleartext: false,
    allowNavigation: [
      "serialanime.us.ci",
      "*.serialanime.us.ci",
      "accounts.google.com",
      "*.google.com",
      "*.googleusercontent.com",
    ],
  },
  plugins: {
    SplashScreen: {
      // Splash screen gösterilmesin: uygulama açılır açılmaz WebView yüklenir.
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: "#0b0b0f",
      androidSplashResourceName: "splash",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0b0b0f",
      overlaysWebView: false,
    },
    Keyboard: {
      resize: "body",
      style: "DARK",
      resizeOnFullScreen: true,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    ScreenOrientation: {
      // Varsayılan dikey; tam ekran oynatıcı yataya çevirir.
    },
  },
};

export default config;