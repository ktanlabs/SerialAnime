import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

/** Uzak görseli OG kartına gömülebilecek data URL'e çevirir; başarısızsa null. */
export async function fetchImageDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) return null;
    const type = response.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
    if (!type.startsWith("image/")) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length === 0 || buffer.length > 6_000_000) return null;
    return `data:${type};base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Marka amblemi: `public/brand/logo.png`. */
export async function readLogoDataUrl(): Promise<string | null> {
  try {
    const logo = await readFile(path.join(process.cwd(), "public/brand/logo.png"));
    return `data:image/png;base64,${logo.toString("base64")}`;
  } catch {
    return null;
  }
}