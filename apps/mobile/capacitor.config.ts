import type { CapacitorConfig } from "@capacitor/cli";

/**
 * iOS + Android kabuğu. `webDir` Vite çıktısıdır; `cap sync` sonrası native projelere kopyalanır.
 * Uygulama tamamen çevrimdışı çalışır: katalog APK/IPA içindedir.
 */
const config: CapacitorConfig = {
  appId: "com.serialanime.app",
  appName: "SerialAnime",
  webDir: "dist",
  backgroundColor: "#17181c",
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: "always",
    backgroundColor: "#17181c",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: "#17181c",
      androidScaleType: "CENTER_CROP",
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      style: "DARK",
      overlaysWebView: true,
    },
  },
};

export default config;
