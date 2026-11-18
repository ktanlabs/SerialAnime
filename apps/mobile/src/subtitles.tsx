import { useEffect, useState } from "react";

/**
 * Altyazı — oynatıcıdaki WebVTT izlerini native metin katmanına çevirir.
 *
 * `expo-video` gömülü (HLS) altyazıları gösterebiliyor, ancak akış köprüsü ayrı `.vtt`
 * dosyaları veriyor; native oynatıcı bunları kendiliğinden çizmiyor. Bu yüzden dosya bir kez
 * indirilip çözülür ve o anki oynatma konumuna düşen satır ekrana basılır — web'deki
 * `SubtitleOverlay` ile aynı davranış.
 */

export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** Aynı dosya her açılışta yeniden indirilmesin. */
const cueCache = new Map<string, Cue[]>();

function parseTime(value: string): number {
  const cleaned = value.trim().replace(",", ".");
  const parts = cleaned.split(":").map(Number);
  if (parts.some((part) => Number.isNaN(part))) return Number.NaN;
  if (parts.length === 3) return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60 + (parts[2] ?? 0);
  if (parts.length === 2) return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
  return parts[0] ?? Number.NaN;
}

/** Basit WebVTT çözücü: zaman aralığı + metin. `NOTE`/`STYLE` blokları atlanır. */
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

/** Verilen adresteki altyazıyı indirir/çözer; adres `null` ise boş liste döner. */
export function useSubtitleCues(url: string | null): Cue[] {
  const [loaded, setLoaded] = useState<{ url: string; cues: Cue[] } | null>(null);

  useEffect(() => {
    if (!url) return;
    const cached = cueCache.get(url);
    if (cached) {
      queueMicrotask(() => setLoaded({ url, cues: cached }));
      return;
    }
    let alive = true;
    fetch(url)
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

  return loaded && loaded.url === url ? loaded.cues : [];
}

/** O anki konuma düşen satırlar (birden fazla olabilir: üst üste binen cue'lar). */
export function cuesAt(cues: Cue[], time: number): Cue[] {
  return cues.filter((cue) => time >= cue.start && time <= cue.end);
}

/** Konuma göre altyazı metnini döndürür; satır yoksa `null`. */
export function subtitleAt(cues: Cue[], time: number): string | null {
  const active = cuesAt(cues, time);
  if (active.length === 0) return null;
  return active.map((cue) => cue.text).join("\n");
}
