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
  if (typeof cap?.isNativePlatform === "function" && cap.isNativePlatform()) {
    try {
      window.localStorage?.setItem("sa_native", "1");
    } catch {
      /* no-op */
    }
    return true;
  }
  // Yedek 1: Capacitor kabuğu URL'ye ?_cap=1 ekler (capacitor.config.ts); ilk yüklemede en güvenilir sinyal.
  try {
    if (new URLSearchParams(window.location.search).get("_cap") === "1") {
      try {
        window.localStorage?.setItem("sa_native", "1");
      } catch {
        /* no-op */
      }
      return true;
    }
    if (window.localStorage?.getItem("sa_native") === "1") return true;
  } catch {
    /* no-op */
  }
  // Yedek 2: köprü henüz enjekte edilmemişse veya eski WebView'da userAgent üzerinden anla.
  const ua = (navigator.userAgent || "").toLowerCase();
  if (ua.includes("capacitor") || ua.includes("; wv") || ua.includes(" wv")) {
    try {
      window.localStorage?.setItem("sa_native", "1");
    } catch {
      /* no-op */
    }
    return true;
  }
  return false;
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
 * Manuel TV zorlama: URL'de ?tv=1 veya localStorage sa_tv=1 varsa TV modunu zorla.
 * Native uygulama olmasa bile (tarayıcıda deneme için) geçerlidir.
 */
function forcedTvOverride(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("tv") === "1") return true;
    if (window.localStorage?.getItem("sa_tv") === "1") return true;
  } catch {
    /* no-op */
  }
  return false;
}

/**
 * Dokunmatik olmayan + geniş ekran buluşsal TV tespiti (native eklenti yoksa yedek).
 */
function heuristicTv(): boolean {
  if (typeof window === "undefined") return false;
  // Manuel zorlama her zaman önceliklidir (native olmasa bile deneme için).
  if (forcedTvOverride()) return true;
  if (!isNativeApp()) return false;
  // Manuel geçersiz kılma: kullanıcı veya geliştirici TV modunu zorlayabilir.
  try {
    if (window.localStorage?.getItem("sa_tv") === "1") return true;
    if (new URLSearchParams(window.location.search).get("tv") === "1") return true;
  } catch {
    /* no-op */
  }
  const ua = (navigator.userAgent || "").toLowerCase();
  const uaTv = ua.includes("tv") || ua.includes("aft") || ua.includes("googletv") || ua.includes("bravia") || ua.includes("shield") || ua.includes("chromecast");
  const touch = navigator.maxTouchPoints ?? 0;
  const width = Math.max(window.innerWidth || 0, window.screen?.width || 0);
  const wide = width >= 960;
  // UA'da TV geçiyorsa dokunmatik şartı olmadan TV say.
  if (uaTv) return true;
  // TV WebView'ları 0-2 dokunma noktası bildirebilir; geniş ekranda TV say.
  if (touch <= 2 && wide) return true;
  // Geniş ekran + dokunmatik yok: TV.
  if (touch === 0 && width >= 1280) return true;
  return false;
}

export function isTv(): boolean {
  if (typeof window === "undefined") return false;
  // Manuel zorlama native olmasa bile (tarayıcıda deneme) TV modunu açar.
  if (forcedTvOverride()) return true;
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
  console.info("[tv] refresh start", { nativeApp: isNativeApp(), href: typeof window !== "undefined" ? window.location.href : null });
  if (isNativeApp()) {
    try {
      window.localStorage?.setItem("sa_native", "1");
    } catch {
      /* no-op */
    }
  }
  // Manuel zorlama: native algılama beklemeden TV moduna geç.
  if (forcedTvOverride()) {
    tvCache = true;
    console.info("[tv] detection", { forced: true, value: true });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("tv-status-changed"));
    }
    return true;
  }
  const native = await detectTvNative();
  // Native algılama bazı TV'lerde yanlış negatif döner; buluşsal tespit de pozitifse TV say.
  const heuristic = heuristicTv();
  const value = native === null ? heuristic : native || heuristic;
  console.info("[tv] detection", { native, heuristic, value });
  tvCache = value;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("tv-status-changed"));
  }
  return value;
}

/**
 * React bileşenleri için TV durumu hook'u.
 */
export function useIsTv(): boolean {
  // Hydration uyumsuzluğunu önlemek için başlangıçta false; mount sonrası hemen buluşsal tespit.
  const [value, setValue] = useState(false);
  useEffect(() => {
    let alive = true;
    // Önce buluşsal tespit ile anında TV moduna geç (yanlış negatiften kaçın).
    // Senkron setState yerine bir sonraki göreve ertelenir; ilk boyama istemciyle aynı kalır.
    const heuristic = heuristicTv();
    const timer = heuristic ? window.setTimeout(() => { if (alive) setValue(true); }, 0) : 0;
    refreshTvStatus().then((next) => {
      if (alive) setValue(next);
    });
    const handler = () => setValue(isTv());
    window.addEventListener("tv-status-changed", handler);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("tv-status-changed", handler);
    };
  }, []);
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
  const sb = plugin<{ hide?: () => Promise<void>; setOverlaysWebView?: (opts: { overlay: boolean }) => Promise<void> }>("StatusBar");
  try {
    await sb?.setOverlaysWebView?.({ overlay: true });
  } catch {
    /* no-op */
  }
  try {
    await sb?.hide?.();
  } catch {
    /* no-op */
  }
}

export async function showStatusBar(): Promise<void> {
  if (!isNativeApp()) return;
  const sb = plugin<{
    show?: () => Promise<void>;
    setOverlaysWebView?: (opts: { overlay: boolean }) => Promise<void>;
    setStyle?: (opts: { style: "LIGHT" | "DARK" }) => Promise<void>;
    setBackgroundColor?: (opts: { color: string }) => Promise<void>;
  }>("StatusBar");
  const dark = typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark";
  // Koyu temada açık ikonlar, açık temada koyu ikonlar görünür olsun.
  try {
    await sb?.setStyle?.({ style: dark ? "LIGHT" : "DARK" });
  } catch {
    /* no-op */
  }
  try {
    await sb?.setBackgroundColor?.({ color: dark ? "#0b0b0f" : "#ffffff" });
  } catch {
    /* no-op */
  }
  try {
    await sb?.setOverlaysWebView?.({ overlay: false });
  } catch {
    /* no-op */
  }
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