"use client";

import { useEffect, useState } from "react";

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
 * Geliştirme TV modu: Android derlemesi olmadan tarayıcıda TV arayüzünü, kumanda
 * tuşlarını ve eşleştirme ekranını denemek için. Yalnızca dev derlemesinde çalışır.
 */
const TV_DEV_STORAGE_KEY = "serialanime:tv-dev";
const TV_PAIR_PREVIEW_KEY = "serialanime:tv-pair-preview";
const TV_SKIP_PAIRING_KEY = "serialanime:tv-skip-pairing";
const TV_DEV_EVENT = "tv-dev-changed";

/** Dev TV modu bu derlemede kullanılabilir mi? */
export function isTvDevModeAvailable(): boolean {
  return process.env.NODE_ENV !== "production";
}

/**
 * Geliştirme TV modu: `?tv=1` / `?tv=0` sorgusu veya localStorage. Ayar yoksa null (otomatik).
 */
function devTvOverride(): boolean | null {
  if (!isTvDevModeAvailable() || typeof window === "undefined") return null;
  try {
    const param = new URLSearchParams(window.location.search).get("tv");
    if (param === "1" || param === "on" || param === "true") return true;
    if (param === "0" || param === "off" || param === "false") return false;
    const stored = window.localStorage.getItem(TV_DEV_STORAGE_KEY);
    if (stored === "on") return true;
    if (stored === "off") return false;
  } catch {
    /* depolama kapalı: otomatik tespit */
  }
  return null;
}

/** Geliştirme TV modunu açar/kapatır; `null` otomatik tespide bırakır. */
export function setDevTv(value: boolean | null): void {
  if (!isTvDevModeAvailable() || typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(TV_DEV_STORAGE_KEY);
    else window.localStorage.setItem(TV_DEV_STORAGE_KEY, value ? "on" : "off");
    // Adresteki ?tv=... artık gereksiz: depolanan değer geçerli.
    const url = new URL(window.location.href);
    if (url.searchParams.has("tv")) {
      url.searchParams.delete("tv");
      window.history.replaceState(null, "", url.toString());
    }
  } catch {
    /* no-op */
  }
  void refreshTvStatus();
}

function readDevFlag(key: string): boolean {
  if (!isTvDevModeAvailable() || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(key) === "on";
  } catch {
    return false;
  }
}

function writeDevFlag(key: string, on: boolean): void {
  if (!isTvDevModeAvailable() || typeof window === "undefined") return;
  try {
    if (on) window.localStorage.setItem(key, "on");
    else window.localStorage.removeItem(key);
  } catch {
    /* no-op */
  }
  window.dispatchEvent(new Event(TV_DEV_EVENT));
}

/** Dev modda eşleştirme ekranını oturum olsa da göster. */
export function isTvPairPreview(): boolean {
  return readDevFlag(TV_PAIR_PREVIEW_KEY);
}

export function setTvPairPreview(on: boolean): void {
  writeDevFlag(TV_PAIR_PREVIEW_KEY, on);
}

/** Dev modda oturum yokken eşleştirme ekranını atla; TV sayfalarını gez. */
export function isTvSkipPairing(): boolean {
  return readDevFlag(TV_SKIP_PAIRING_KEY);
}

export function setTvSkipPairing(on: boolean): void {
  writeDevFlag(TV_SKIP_PAIRING_KEY, on);
}

/**
 * Android TV / TV benzeri bir ortamda mı çalışıyoruz?
 * Native uygulama + dokunmatik yok + geniş ekran.
 */
/**
 * Native eklentiden gelen TV sonucu önbellekte tutulur; henüz ölçülmediyse null.
 */
let tvCache: boolean | null = null;

/**
 * Dokunmatik olmayan + geniş ekran buluşsal TV tespiti (native eklenti yoksa yedek).
 */
function heuristicTv(): boolean {
  if (typeof window === "undefined") return false;
  if (!isNativeApp()) return false;
  const touch = navigator.maxTouchPoints ?? 0;
  const wide = window.innerWidth >= 1280 || window.screen?.width >= 1280;
  return touch === 0 && wide;
}

export function isTv(): boolean {
  if (typeof window === "undefined") return false;
  const override = devTvOverride();
  if (override !== null) return override;
  if (!isNativeApp()) return false;
  if (tvCache !== null) return tvCache;
  return heuristicTv();
}

/**
 * Native eklentiden TV durumunu okur ve önbelleği günceller. Tarayıcıda null döner.
 */
export async function detectTvNative(): Promise<boolean | null> {
  if (!isNativeApp()) return null;
  const tv = plugin<{ isTv?: () => Promise<{ isTv?: boolean }> }>("Tv");
  try {
    const result = await tv?.isTv?.();
    if (typeof result?.isTv === "boolean") return result.isTv;
  } catch {
    /* no-op */
  }
  return null;
}

/**
 * TV durumunu yeniler (native eklenti varsa onu kullanır) ve bir olay yayınlar.
 */
export async function refreshTvStatus(): Promise<boolean> {
  const override = devTvOverride();
  const native = override === null ? await detectTvNative() : null;
  const value = override !== null ? override : native === null ? heuristicTv() : native;
  tvCache = value;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("tv-status-changed"));
    window.dispatchEvent(new Event(TV_DEV_EVENT));
  }
  return value;
}

/**
 * React bileşenleri için TV durumu hook'u.
 */
export function useIsTv(): boolean {
  const [value, setValue] = useState(() => isTv());
  useEffect(() => {
    let alive = true;
    refreshTvStatus().then((next) => {
      if (alive) setValue(next);
    });
    const handler = () => setValue(isTv());
    window.addEventListener("tv-status-changed", handler);
    return () => {
      alive = false;
      window.removeEventListener("tv-status-changed", handler);
    };
  }, []);
  return value;
}

/** Dev moddaki eşleştirme deneme bayraklarını izler. */
export function useTvPairPreview(): boolean {
  return useDevFlag(isTvPairPreview);
}

export function useTvSkipPairing(): boolean {
  return useDevFlag(isTvSkipPairing);
}

function useDevFlag(read: () => boolean): boolean {
  const [value, setValue] = useState(() => read());
  useEffect(() => {
    const handler = () => setValue(read());
    window.addEventListener(TV_DEV_EVENT, handler);
    return () => window.removeEventListener(TV_DEV_EVENT, handler);
  }, [read]);
  return value;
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