import { Capacitor } from "@capacitor/core";

export const isNative = Capacitor.isNativePlatform();

/** TV'de sistem çubukları gizlenir; web önizlemede hiçbir şey yapılmaz. */
export async function setupTvChrome(): Promise<void> {
  if (!isNative) return;
  try {
    const { StatusBar } = await import("@capacitor/status-bar");
    await StatusBar.hide();
  } catch {
    /* yut */
  }
}

/** Kumandanın "geri" tuşu: geçmiş varsa geri döner. */
export function installBackButton(onBack: () => boolean): () => void {
  if (!isNative) return () => undefined;
  let remove: (() => void) | null = null;
  void import("@capacitor/app").then(({ App }) => {
    void App.addListener("backButton", () => {
      if (!onBack()) void App.exitApp();
    }).then((handle) => {
      remove = () => void handle.remove();
    });
  });
  return () => remove?.();
}
