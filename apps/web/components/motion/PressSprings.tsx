"use client";

import { animate, type AnimationPlaybackControls } from "motion/react";
import { useEffect } from "react";

/*
 * Basma yayları — Unbound'ın PressSprings'i (apps/web/src/components/motion/press-springs.tsx).
 *
 * Her `.press` ve `.press-flat` öğesinin basma/hover hareketini tek bir olay dinleyici
 * kümesinden sürer. `press` düğmeleri piksel olarak sahneye iner (`--press-y`),
 * `press-flat` olanlar hafifçe küçülür (`--press-scale`). Değerler CSS'e yazılır;
 * yeniden render yok, düzen kayması yok.
 */

type PressKind = "ledge" | "flat";
type PressState = "rest" | "hover" | "pressed";

const TARGETS: Record<PressKind, Record<PressState, number>> = {
  ledge: { rest: 0, hover: -1, pressed: 4 },
  flat: { rest: 1, hover: 1, pressed: 0.96 },
};

const PROPERTY: Record<PressKind, string> = { ledge: "--press-y", flat: "--press-scale" };

const running = new WeakMap<HTMLElement, AnimationPlaybackControls>();

function pressable(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const node = target.closest<HTMLElement>(".press, .press-flat");
  if (!node || node.matches(':disabled, [aria-disabled="true"]')) return null;
  return node;
}

function kindOf(node: HTMLElement): PressKind {
  // İki sınıfı da taşıyan öğede (aktif olunca düğmeye dönen bağlantı) sahne kazanır.
  return node.classList.contains("press") ? "ledge" : "flat";
}

function animateTo(node: HTMLElement, state: PressState) {
  const kind = kindOf(node);
  const property = PROPERTY[kind];
  const from = Number.parseFloat(node.style.getPropertyValue(property)) || TARGETS[kind].rest;
  const to = TARGETS[kind][state];
  const reduced =
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  running.get(node)?.stop();

  const controls = animate(from, to, {
    // Basış sıkı ve hızlıdır (parmağın altında kayıt olur), bırakış bir tık yaylanır.
    type: "spring",
    stiffness: state === "pressed" ? 900 : 520,
    damping: state === "pressed" ? 40 : 22,
    duration: reduced ? 0 : undefined,
    onUpdate: (value) => node.style.setProperty(property, String(value)),
  });

  running.set(node, controls);
}

export function PressSprings() {
  useEffect(() => {
    let held: HTMLElement | null = null;

    function release() {
      if (!held) return;
      animateTo(held, held.matches(":hover") ? "hover" : "rest");
      held = null;
    }

    function onPointerDown(event: PointerEvent) {
      if (event.button !== 0) return;
      held = pressable(event.target);
      if (held) animateTo(held, "pressed");
    }

    // Hover yalnızca fareyledir: dokunmatikte basıştan sonra takılı kalırdı.
    function onPointerOver(event: PointerEvent) {
      const node = pressable(event.target);
      if (!node || event.pointerType !== "mouse" || node === held) return;
      if (!node.contains(event.relatedTarget as Node | null)) animateTo(node, "hover");
    }

    function onPointerOut(event: PointerEvent) {
      const node = pressable(event.target);
      if (!node || node === held || node.contains(event.relatedTarget as Node | null)) return;
      animateTo(node, "rest");
    }

    function onKeyDown(event: KeyboardEvent) {
      if ((event.key !== " " && event.key !== "Enter") || event.repeat) return;
      const node = pressable(event.target);
      if (!node) return;
      held = node;
      animateTo(node, "pressed");
    }

    const listeners = [
      ["pointerdown", onPointerDown],
      ["pointerup", release],
      ["pointercancel", release],
      ["pointerover", onPointerOver],
      ["pointerout", onPointerOut],
      ["keydown", onKeyDown],
      ["keyup", release],
    ] as const;

    for (const [type, listener] of listeners) {
      document.addEventListener(type, listener as EventListener, { capture: true, passive: true });
    }

    return () => {
      for (const [type, listener] of listeners) {
        document.removeEventListener(type, listener as EventListener, { capture: true });
      }
    };
  }, []);

  return null;
}

export default PressSprings;
