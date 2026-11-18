"use client";

import { useEffect, useState } from "react";

interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Aynı altyazı dosyası her karede yeniden indirilmesin. */
const cueCache = new Map<string, Cue[]>();

function parseTime(value: string): number {
  const cleaned = value.trim().replace(",", ".");
  const parts = cleaned.split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return Number.NaN;
  if (parts.length === 3) return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
  if (parts.length === 2) return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  return parts[0] ?? Number.NaN;
}

/** Basit WebVTT çözücü: zaman aralığı + metin. `NOTE`, `STYLE` blokları atlanır. */
export function parseVtt(raw: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = raw.replace(/\r\n/g, "\n").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim() !== "");
    if (lines.length === 0) continue;
    const timingIndex = lines.findIndex((line) => line.includes("-->"));
    if (timingIndex === -1) continue;
    const [from, to] = lines[timingIndex]!.split("-->");
    const start = parseTime(from ?? "");
    const end = parseTime((to ?? "").trim().split(/\s+/)[0] ?? "");
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    const text = lines
      .slice(timingIndex + 1)
      .join("\n")
      .replace(/<[^>]*>/g, "")
      .trim();
    if (text) cues.push({ start, end, text });
  }
  return cues;
}

/**
 * WebGL görüntü motoru açıkken `<video>` karesi tuvale çizildiği için tarayıcının kendi
 * altyazı katmanı görünmez olur. Bu bileşen seçili WebVTT dosyasını çözüp altyazıyı
 * doğrudan sayfaya basar. Gömülü (HLS) altyazılarda dosya adresi olmadığı için `null` verilir.
 */
export function SubtitleOverlay({ url, currentTime }: { url: string | null; currentTime: number }) {
  const [loaded, setLoaded] = useState<{ url: string; cues: Cue[] } | null>(null);

  useEffect(() => {
    if (!url) return;
    const cached = cueCache.get(url);
    if (cached) {
      // Senkron setState yerine mikro görev: önbellek hazırsa bir sonraki turda yansır.
      queueMicrotask(() => setLoaded({ url, cues: cached }));
      return;
    }
    let alive = true;
    fetch(url, { cache: "force-cache" })
      .then((response) => (response.ok ? response.text() : ""))
      .then((raw) => {
        const parsed = parseVtt(raw);
        cueCache.set(url, parsed);
        if (alive) setLoaded({ url, cues: parsed });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [url]);

  const cues = loaded && loaded.url === url ? loaded.cues : [];
  if (!url || cues.length === 0) return null;
  const active = cues.filter((cue) => currentTime >= cue.start && currentTime <= cue.end);
  if (active.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-24 z-[15] flex flex-col items-center gap-1 px-4 text-center sm:bottom-28">
      {active.map((cue) => (
        <p
          key={`${cue.start}-${cue.end}-${cue.text.slice(0, 12)}`}
          className="max-w-3xl whitespace-pre-line rounded-md bg-black/55 px-2 py-0.5 text-[0.95rem] font-semibold leading-snug text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9)] sm:text-lg"
        >
          {cue.text}
        </p>
      ))}
    </div>
  );
}
