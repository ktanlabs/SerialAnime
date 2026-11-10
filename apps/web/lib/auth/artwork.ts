import "server-only";

import { listTrending } from "@/lib/catalog/catalog";

/** Poster duvarı için yeterli; veritabanı yavaşsa giriş sayfasını bekletmeye değmez. */
const ARTWORK_TIMEOUT_MS = 1200;

/**
 * Giriş/kayıt sayfalarındaki marka panelinde kullanılan anime kapakları.
 * Veritabanı yoksa, yavaşsa veya hiç kapak yoksa boş dizi döner; sayfa gradyanla render edilir.
 */
export async function loadAuthArtwork(): Promise<string[]> {
  const covers = await Promise.race([
    listTrending(null, 8).catch(() => null),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), ARTWORK_TIMEOUT_MS).unref?.();
    }),
  ]);
  if (!covers) return [];
  return covers.map((anime) => anime.coverUrl).filter((url): url is string => Boolean(url));
}
