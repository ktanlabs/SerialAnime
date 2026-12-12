"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/core/cn";

const STORAGE_KEY = "serialanime.tour.v1";
const OPEN_EVENT = "serialanime:tour:start";

interface Step {
  target: string;
  title: string;
  body: string;
}

const STEPS: readonly Step[] = [
  { target: "search", title: "Buradan ara", body: "Anime, bölüm ya da kullanıcı ara. Klavyeden / tuşu da arama kutusunu açar." },
  { target: "tasks", title: "Günlük görevler", body: "Her gün yeni görevler açılır; tamamlayınca XP ve Sakura kazanırsın." },
  { target: "notifications", title: "Bildirimler", body: "Beğeniler, yanıtlar, bahsetmeler ve takipler tek yerde toplanır." },
  { target: "profile", title: "Profilin", body: "Seviye, rozet ve listelerin burada; bannerını ayarlardan seçebilirsin." },
  { target: "bottom-nav", title: "Alt menü", body: "Mobilde ana sayfa, topluluk, profil ve ayarlara tek dokunuşla geç." },
  { target: "menu", title: "Tüm menü", body: "Katalog, takvim, topluluk ve daha fazlası bu menüde." },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOOLTIP_WIDTH = 320;
const GAP = 14;

function measureTarget(target: string): Rect | null {
  if (typeof document === "undefined") return null;
  const element = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
  if (!element) return null;
  const box = element.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return null;
  if (box.bottom < 0 || box.top > window.innerHeight) return null;
  return { top: box.top, left: box.left, width: box.width, height: box.height };
}

/**
 * İlk ziyarette açılan rehber tur. Hedefler `data-tour` ile işaretlidir; ekranda olmayan
 * adımlar (ör. masaüstünde gizli alt menü) atlanır. Tamamlanınca cihazda hatırlanır ve
 * `serialanime:tour:start` olayıyla yeniden başlatılabilir.
 */
export function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);

  const start = useCallback(() => {
    const available = STEPS.filter((step) => measureTarget(step.target) !== null);
    if (available.length === 0) return;
    setSteps(available);
    setIndex(0);
    setRect(measureTarget(available[0]!.target));
    setOpen(true);
  }, []);

  const finish = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "done");
    } catch {
      // Gizli mod: hatırlanmasa da tur kapanır.
    }
    setOpen(false);
  }, []);

  const go = useCallback(
    (next: number) => {
      if (next < 0 || next >= steps.length) return;
      // Ölçülemeyen adımı (ör. ekranda olmayan öğe) atla.
      for (let candidate = next; candidate < steps.length; candidate += 1) {
        const step = steps[candidate];
        if (!step) break;
        const nextRect = measureTarget(step.target);
        if (nextRect) {
          setIndex(candidate);
          setRect(nextRect);
          return;
        }
      }
    },
    [steps],
  );

  // İlk açılış + yeniden başlatma olayı
  useEffect(() => {
    let seen = true;
    try {
      seen = window.localStorage.getItem(STORAGE_KEY) === "done";
    } catch {
      seen = true;
    }
    const timer = seen ? null : window.setTimeout(start, 1400);
    const listener = () => start();
    window.addEventListener(OPEN_EVENT, listener);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener(OPEN_EVENT, listener);
    };
  }, [start]);

  // Ölçüyü güncel tut (kaydırma, döndürme)
  useEffect(() => {
    if (!open) return;
    const step = steps[index];
    if (!step) return;
    const update = () => {
      const next = measureTarget(step.target);
      if (next) setRect(next);
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, index, steps]);

  // Klavye: Esc kapat, oklarla gezin
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        go(index + 1);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(index - 1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, index, finish, go]);

  useEffect(() => {
    if (open) primaryRef.current?.focus();
  }, [open, index]);

  const step = steps[index];
  if (!open || !rect || !step) return null;

  const total = steps.length;
  const isLast = index === total - 1;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  const width = Math.min(TOOLTIP_WIDTH, viewportWidth - 24);
  const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, 12), viewportWidth - width - 12);
  const below = rect.top + rect.height + GAP;
  const top = below + 200 < viewportHeight ? below : Math.max(rect.top - 200 - GAP, 12);

  return (
    <div className="pointer-events-none fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Karartma + hedefin etrafındaki aydınlık alan */}
      <div
        aria-hidden="true"
        className="absolute rounded-surface border-2 border-primary/80 transition-all duration-200"
        style={{
          top: rect.top - 6,
          left: rect.left - 6,
          width: rect.width + 12,
          height: rect.height + 12,
          boxShadow: "0 0 0 9999px rgb(8 10 16 / 0.62)",
        }}
      />

      <div
        className="pointer-events-auto absolute rounded-surface border border-border bg-card p-4 shadow-sm"
        style={{ top, left, width }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary tabular-nums">
            {index + 1}/{total}
          </p>
          <button
            type="button"
            onClick={finish}
            aria-label="Turu kapat"
            className="-mr-1 -mt-1 grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <h2 id="tour-title" className="mt-1 text-base font-bold tracking-tight">
          {step.title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="h-9 rounded-control px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Atla
          </button>
          <div className="flex items-center gap-1.5">
            {index > 0 ? (
              <button
                type="button"
                onClick={() => go(index - 1)}
                className="grid size-9 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Önceki adım"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              ref={primaryRef}
              type="button"
              onClick={() => (isLast ? finish() : go(index + 1))}
              className="inline-flex h-9 items-center gap-1.5 rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95"
            >
              {isLast ? "Bitir" : "İleri"}
              {isLast ? null : <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-1" aria-hidden="true">
          {steps.map((item, dot) => (
            <span
              key={item.target}
              className={cn("h-1 rounded-full transition-all", dot === index ? "w-5 bg-primary" : "w-1.5 bg-line")}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Turu yeniden başlatır (profildeki "Site turunu başlat" düğmesi kullanır). */
export function startTour() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}
