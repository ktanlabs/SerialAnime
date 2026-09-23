import "server-only";

import type { EpisodeRef, ResolvedEpisode, VideoProvider } from "@/lib/player/types";

/**
 * Kayıtlı kaynak sağlayıcılar. Faz 9'a kadar BOŞ: video kaynağı kararı site tamamlandıktan sonra,
 * ayrıca verilecek. Sağlayıcı eklemek = bu diziye bir `VideoProvider` eklemek (lisans bilgisiyle).
 */
const PROVIDERS: readonly VideoProvider[] = [];

/** Sağlayıcıları sırayla dener; lisans kanıtı olmayan sonuç asla kabul edilmez. */
export async function resolveEpisode(ref: EpisodeRef): Promise<ResolvedEpisode | null> {
  for (const provider of PROVIDERS) {
    try {
      const resolved = await provider.resolve(ref);
      if (resolved && resolved.license.proof.trim() !== "" && resolved.license.holder.trim() !== "") return resolved;
    } catch {
      // Bir sağlayıcının hatası diğerlerini engellemez.
    }
  }
  return null;
}
