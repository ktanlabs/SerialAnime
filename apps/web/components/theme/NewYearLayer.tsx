"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  NEW_YEAR_EVENT,
  NEW_YEAR_STORAGE_KEY,
  isNewYearEnabled,
  readNewYearPref,
  type NewYearPref,
} from "@/lib/core/new-year";

function subscribePref(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === NEW_YEAR_STORAGE_KEY) callback();
  };
  window.addEventListener(NEW_YEAR_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(NEW_YEAR_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function readReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
  alpha: number;
}

interface Mote {
  x: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
  alpha: number;
}

/**
 * Mevsimsel yılbaşı katmanı.
 *
 * Tek bir canvas üzerinde çizilir (DOM düğümü üretmez), `pointer-events: none` olduğundan
 * etkileşimi engellemez. Oyuncu (z-30) ve üst çubuk (z-40) katmanlarının altında kalır.
 * `prefers-reduced-motion` açıkken hiç çizilmez; "Sakin" kullanıcı tercihi de aynı capsa girer.
 */
export function NewYearLayer() {
  const pref = useSyncExternalStore<NewYearPref>(subscribePref, readNewYearPref, () => "auto");
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion, () => false);
  const active = isNewYearEnabled(pref) && !reducedMotion;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let running = false;
    let flakes: Flake[] = [];
    let motes: Mote[] = [];
    let lightTheme = document.documentElement.getAttribute("data-theme") === "light";

    const themeObserver = new MutationObserver(() => {
      lightTheme = document.documentElement.getAttribute("data-theme") === "light";
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const mobile = window.matchMedia("(max-width: 640px)").matches;

    function makeFlake(initial: boolean): Flake {
      return {
        x: Math.random() * width,
        y: initial ? Math.random() * height : -8,
        radius: 0.6 + Math.random() * 1.7,
        speed: 14 + Math.random() * 34,
        drift: 12 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.5,
      };
    }

    function makeMote(): Mote {
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 16 + Math.random() * 30,
        speed: 4 + Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.035 + Math.random() * 0.04,
      };
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas!.width = Math.max(1, Math.floor(width * dpr));
      canvas!.height = Math.max(1, Math.floor(height * dpr));
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const flakeCount = mobile ? 22 : Math.min(72, Math.round((width * height) / 24_000));
      flakes = Array.from({ length: flakeCount }, () => makeFlake(true));
      motes = Array.from({ length: mobile ? 3 : 6 }, makeMote);
    }

    function draw(now: number) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(48, now - last || 16) / 1000;
      last = now;

      context!.clearRect(0, 0, width, height);

      // Hafif ışık halkaları: koyu temada buz mavisi, açık temada soluk gök mavisi.
      for (const mote of motes) {
        mote.y -= mote.speed * dt;
        mote.x += Math.sin(now / 5200 + mote.phase) * 6 * dt;
        if (mote.y < -mote.radius) {
          mote.y = height + mote.radius;
          mote.x = Math.random() * width;
        }
        const gradient = context!.createRadialGradient(mote.x, mote.y, 0, mote.x, mote.y, mote.radius);
        const tint = lightTheme ? "176, 204, 236" : "210, 228, 255";
        gradient.addColorStop(0, `rgba(${tint}, ${mote.alpha})`);
        gradient.addColorStop(1, `rgba(${tint}, 0)`);
        context!.fillStyle = gradient;
        context!.beginPath();
        context!.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
        context!.fill();
      }

      // Zarif kar taneleri: yavaş düşüş, yumuşak salınım.
      const flakeTint = lightTheme ? "132, 168, 214" : "255, 255, 255";
      for (const flake of flakes) {
        flake.y += flake.speed * dt;
        const sway = Math.sin(now / 2600 + flake.phase) * flake.drift;
        const x = flake.x + sway;
        if (flake.y > height + 8) {
          Object.assign(flake, makeFlake(false));
        }
        context!.fillStyle = `rgba(${flakeTint}, ${lightTheme ? flake.alpha * 0.75 : flake.alpha})`;
        context!.beginPath();
        context!.arc(x, flake.y, flake.radius, 0, Math.PI * 2);
        context!.fill();
      }

      raf = window.requestAnimationFrame(draw);
    }

    function start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = window.requestAnimationFrame(draw);
    }

    function stop() {
      running = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    }

    function onVisibility() {
      if (document.hidden) stop();
      else start();
    }

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    if (!document.hidden) start();

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      themeObserver.disconnect();
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-new-year-layer
      className="pointer-events-none fixed inset-0 z-[1]"
    />
  );
}
