/**
 * Uzaktan kumanda ile gezinme.
 *
 * Android TV WebView'unda D-pad okları `keydown` olarak gelir. Tarayıcının kendi odak
 * sırası ızgara/raf düzenlerinde sezgilik dışı kalır; burada odaklanabilir öğeler
 * (`[data-focusable]`) geometrik olarak karşılaştırılır: aynı satır/kolon tercih edilir.
 */

const DIRECTIONS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const;
type Direction = (typeof DIRECTIONS)[number];

function isDirection(key: string): key is Direction {
  return (DIRECTIONS as readonly string[]).includes(key);
}

function focusables(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-focusable]")).filter((element) => {
    if (element.hasAttribute("disabled")) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) > 0.05;
  });
}

function center(rect: DOMRect): { x: number; y: number } {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function move(direction: Direction): void {
  const all = focusables();
  if (all.length === 0) return;
  const current = (document.activeElement as HTMLElement | null) ?? null;
  const active = current && all.includes(current) ? current : null;

  if (!active) {
    all[0]?.focus();
    return;
  }

  const from = active.getBoundingClientRect();
  const origin = center(from);
  let best: { element: HTMLElement; score: number } | null = null;

  for (const candidate of all) {
    if (candidate === active) continue;
    const rect = candidate.getBoundingClientRect();
    const point = center(rect);
    const dx = point.x - origin.x;
    const dy = point.y - origin.y;

    let primary = 0;
    let cross = 0;
    switch (direction) {
      case "ArrowRight":
        if (dx <= 6) continue;
        primary = dx;
        cross = Math.abs(dy);
        break;
      case "ArrowLeft":
        if (dx >= -6) continue;
        primary = -dx;
        cross = Math.abs(dy);
        break;
      case "ArrowDown":
        if (dy <= 6) continue;
        primary = dy;
        cross = Math.abs(dx);
        break;
      default:
        if (dy >= -6) continue;
        primary = -dy;
        cross = Math.abs(dx);
        break;
    }

    // Aynı satırdaki komşu, çaprazdaki uzak öğeden daha yakın sayılır.
    const score = primary + cross * 2.2;
    if (!best || score < best.score) best = { element: candidate, score };
  }

  if (best) {
    best.element.focus();
    best.element.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }
}

let installed = false;

export function installSpatialNavigation(): () => void {
  if (installed) return () => undefined;
  installed = true;

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isDirection(event.key)) return;
    // Metin alanında ok tuşları imleci taşır.
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    event.preventDefault();
    move(event.key);
  };

  const onFocusIn = (event: FocusEvent) => {
    const element = event.target as HTMLElement | null;
    if (!element || !element.hasAttribute("data-focusable")) return;
    element.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  };

  window.addEventListener("keydown", onKeyDown);
  document.addEventListener("focusin", onFocusIn);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("focusin", onFocusIn);
    installed = false;
  };
}

/** Ekran değişince ilk odaklanabilir öğeye (ya da `[data-autofocus]`e) geçer. */
export function focusFirst(): void {
  window.setTimeout(() => {
    const preferred = document.querySelector<HTMLElement>("[data-autofocus][data-focusable]");
    const target = preferred ?? focusables()[0];
    target?.focus();
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, 60);
}
