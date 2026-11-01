import "server-only";

import { databaseProvider } from "@/lib/player/providers/database";
import type { EpisodeRef, ResolvedEpisode, VideoProvider } from "@/lib/player/types";

/**
 * Kayıtlı kaynak sağlayıcılar. Şimdilik tek sağlayıcı var: yönetim panelinden, hak sahibi ve belge kaydıyla
 * eklenen kaynaklar (`providers/database.ts`). Sağlayıcı eklemek = bu diziye bir `VideoProvider` eklemek
 * (her sonuç `license` bilgisi taşımak zorunda; aşağıdaki kapı bunu zorlar).
 */
const PROVIDERS: readonly VideoProvider[] = [databaseProvider];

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
