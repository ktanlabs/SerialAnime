"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useIsTv } from "@/lib/platform/capacitor";

const FOCUSABLE = 'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Oynatıcı açıkken tüm kumanda girdisi oynatıcıya aittir. */
function playerMounted(): boolean {
  return document.querySelector("[data-player-shell]") !== null;
}

function moveFocus(direction: "up" | "down" | "left" | "right") {
  const active = document.activeElement as HTMLElement | null;
  const isVisible = (el: HTMLElement) => el.getClientRects().length > 0;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el !== active && !el.hasAttribute("disabled") && isVisible(el) && !el.closest("[data-tv-dev]"),
  );
  if (candidates.length === 0) return;

  const origin = active?.getBoundingClientRect() ?? new DOMRect(window.innerWidth / 2, window.innerHeight / 2, 0, 0);
  const ocx = origin.left + origin.width / 2;
  const ocy = origin.top + origin.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of candidates) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dx = cx - ocx;
    const dy = cy - ocy;
    let inDir = false;
    if (direction === "up") inDir = dy < -5;
    else if (direction === "down") inDir = dy > 5;
    else if (direction === "left") inDir = dx < -5;
    else inDir = dx > 5;
    if (!inDir) continue;
    const dist = Math.hypot(dx, dy);
    if (dist < bestScore) {
      bestScore = dist;
      best = el;
    }
  }
  best?.focus();
}

export function TvSpatialNav() {
  const router = useRouter();
  const pathname = usePathname();
  const tv = useIsTv();

  // Yeni sayfada odağı ana içeriğe veya ilk odaklanabilir öğeye taşı.
  useEffect(() => {
    if (!tv) return;
    const timer = window.setTimeout(() => {
      const main = document.getElementById("icerik");
      // Önce sayfa içeriğine odaklan; alt kısayol çubuğu içeriğin önüne geçmesin.
      const inMain = main
        ? Array.from(main.querySelectorAll<HTMLElement>(FOCUSABLE)).find(
            (el) => el.getClientRects().length > 0 && !el.closest("[data-tv-dev]"),
          )
        : undefined;
      const first =
        inMain ??
        Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).find(
          (el) => el.getClientRects().length > 0 && !el.closest("[data-tv-dev]"),
        );
      if (first) first.focus();
      else main?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [pathname, tv]);

  useEffect(() => {
    if (!tv) return;

    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const target = e.target as HTMLElement | null;
      const typing = target?.matches("input, textarea, select, [contenteditable=\"true\"]");

      // Oynatıcı açıkken tüm kumanda girdisi oynatıcıya aittir; burada gezinme yapma.
      if (playerMounted()) return;

      switch (e.key) {
        case "ArrowUp":
        case "ArrowDown":
        case "ArrowLeft":
        case "ArrowRight":
          if (typing) return;
          e.preventDefault();
          moveFocus(e.key === "ArrowUp" ? "up" : e.key === "ArrowDown" ? "down" : e.key === "ArrowLeft" ? "left" : "right");
          break;
        case "Enter":
        case " ":
          if (typing) return;
          if (active && (active.tagName === "A" || active.tagName === "BUTTON")) {
            e.preventDefault();
            active.click();
          }
          break;
        case "Escape":
        case "Backspace":
          e.preventDefault();
          router.back();
          break;
        default:
          break;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, tv]);

  return null;
}
