"use client";

/**
 * Capacitor kabuğu içinde mi çalışıyoruz? Web sitesi tarayıcıda açıldığında bu
 * değer false'dur; uygulama (Capacitor WebView) içinde true'dur. Native eklentiler
 * yalnızca uygulama içinde çağrılır, tarayıcıda no-op olur.
 */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

type CapPlugin<T = unknown> = T | undefined;

function plugin<T>(name: string): CapPlugin<T> {
  if (typeof window === "undefined") return undefined;
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } }).Capacitor;
  return cap?.Plugins?.[name] as CapPlugin<T>;
}

export async function lockLandscape(): Promise<void> {
  if (!isNativeApp()) return;
  const so = plugin<{ lock?: (opts: { orientation: string }) => Promise<void> }>("ScreenOrientation");
  try {
    await so?.lock?.({ orientation: "landscape" });
  } catch {
    /* no-op */
  }
}

export async function unlockOrientation(): Promise<void> {
  if (!isNativeApp()) return;
  const so = plugin<{ unlock?: () => Promise<void> }>("ScreenOrientation");
  try {
    await so?.unlock?.();
  } catch {
    /* no-op */
  }
}

export async function hideStatusBar(): Promise<void> {
  if (!isNativeApp()) return;
  const sb = plugin<{ hide?: () => Promise<void> }>("StatusBar");
  try {
    await sb?.hide?.();
  } catch {
    /* no-op */
  }
}

export async function showStatusBar(): Promise<void> {
  if (!isNativeApp()) return;
  const sb = plugin<{ show?: () => Promise<void> }>("StatusBar");
  try {
    await sb?.show?.();
  } catch {
    /* no-op */
  }
}

export async function hapticImpact(style: "light" | "medium" | "heavy" = "light"): Promise<void> {
  if (!isNativeApp()) return;
  const h = plugin<{ impact?: (opts: { style: string }) => Promise<void> }>("Haptics");
  try {
    await h?.impact?.({ style });
  } catch {
    /* no-op */
  }
}