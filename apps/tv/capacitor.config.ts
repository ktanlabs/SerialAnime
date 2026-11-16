import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Android TV kabuğu. Aynı web paketi; TV'ye özgü 10-feet arayüz `src/tv.css` içinde.
 * Uygulama kumandayla gezilir: D-pad yön tuşları, OK ve geri.
 */
const config: CapacitorConfig = {
  appId: "com.serialanime.tv",
  appName: "SerialAnime TV",
  webDir: "dist",
  backgroundColor: "#0d0e12",
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
    },
  },
};

export default config;
