"use client";

/**
 * Capacitor kabuğu içinde mi çalışıyoruz? Web sitesi tarayıcıda açıldığında bu
 * değer false'dur; uygulama (Capacitor WebView) içinde true'dur. Native eklentiler
 * yalnızca uygulama içinde çağrılır, tarayıcıda no-op olur.
 */
/**
 * Native uygulamanın kurulu sürümünü (versionName) döndürür. Tarayıcıda null.
 */
export async function getAppVersion(): Promise<string | null> {
  if (!isNativeApp()) return null;
  const app = plugin<{ getInfo?: () => Promise<{ version?: string; build?: string }> }>("App");
  try {
    const info = await app?.getInfo?.();
    return info?.version ?? null;
  } catch {
    return null;
  }
}

/**
 * Çalışma platformu: "ios", "android" veya "web".
 */
export function getPlatform(): "ios" | "android" | "web" {
  if (typeof window === "undefined") return "web";
  const cap = (window as unknown as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  const platform = cap?.getPlatform?.();
  if (platform === "ios" || platform === "android") return platform;
  return "web";
}

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

/**
 * Android TV / TV benzeri bir ortamda mı çalışıyoruz?
 * Native uygulama + dokunmatik yok + geniş ekran.
 */
export function isTv(): boolean {
  if (typeof window === "undefined") return false;
  if (!isNativeApp()) return false;
  const touch = navigator.maxTouchPoints ?? 0;
  const wide = window.innerWidth >= 1280 || window.screen?.width >= 1280;
  return touch === 0 && wide;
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

/**
 * Native uygulamada harici/tarayıcı içi OAuth sayfasını açar (sistem tarayıcısı).
 * Tarayıcıda no-op: normal redirect kullanılır.
 */
export async function openExternalUrl(url: string): Promise<void> {
  if (!isNativeApp()) {
    window.location.href = url;
    return;
  }
  const browser = plugin<{ open?: (opts: { url: string; windowName?: string }) => Promise<void> }>("Browser");
  try {
    await browser?.open?.({ url, windowName: "_system" });
  } catch {
    window.location.href = url;
  }
}

/**
 * Uygulama bir deep link (com.serialanime.app://...) ile açıldığında çağrılır.
 * Dönen fonksiyon dinleyiciyi kaldırır.
 */
export async function getLaunchUrl(): Promise<string | null> {
  if (!isNativeApp()) return null;
  const app = plugin<{ getLaunchUrl?: () => Promise<{ url?: string } | null> }>("App");
  try {
    const result = await app?.getLaunchUrl?.();
    return result?.url ?? null;
  } catch {
    return null;
  }
}

export function onAppUrlOpen(callback: (url: string) => void): () => void {
  if (!isNativeApp()) return () => undefined;
  const app = plugin<{ addListener?: (event: string, cb: (ev: { url?: string }) => void) => { remove?: () => void } }>("App");
  try {
    const handle = app?.addListener?.("appUrlOpen", (ev) => {
      if (ev?.url) callback(ev.url);
    });
    return () => {
      try {
        handle?.remove?.();
      } catch {
        /* no-op */
      }
    };
  } catch {
    return () => undefined;
  }
}

export async function closeExternalBrowser(): Promise<void> {
  if (!isNativeApp()) return;
  const browser = plugin<{ close?: () => Promise<void> }>("Browser");
  try {
    await browser?.close?.();
  } catch {
    /* no-op */
  }
}