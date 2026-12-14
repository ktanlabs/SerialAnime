"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useIsTv } from "@/lib/platform/capacitor";

const FOCUSABLE = 'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

function moveFocus(direction: "up" | "down" | "left" | "right") {
  const active = document.activeElement as HTMLElement | null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el !== active && !el.hasAttribute("disabled") && el.offsetParent !== null,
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
  if (best) {
    best.focus();
    try {
      best.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    } catch {
      /* no-op */
    }
  }
}

export function TvSpatialNav() {
  const router = useRouter();
  const tv = useIsTv();

  useEffect(() => {
    if (!tv) return;

    // Hiçbir öğe odaklı değilse kumandanın ilk basışı sayfayı gezmeye başlatır:
    // odaklanabilir ilk öğeye geçilir. Aksi halde ok tuşları boşa giderdi.
    const focusFirst = () => {
      if (document.activeElement && document.activeElement !== document.body) return false;
      const first = document.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus({ preventScroll: true });
      return Boolean(first);
    };

    const onKey = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) && focusFirst()) {
        e.preventDefault();
        return;
      }
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          moveFocus("up");
          break;
        case "ArrowDown":
          e.preventDefault();
          moveFocus("down");
          break;
        case "ArrowLeft":
          e.preventDefault();
          moveFocus("left");
          break;
        case "ArrowRight":
          e.preventDefault();
          moveFocus("right");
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
