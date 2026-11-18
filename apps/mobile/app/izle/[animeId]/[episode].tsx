import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { ErrorBoundary } from "../../../src/error-boundary";
import { PlayerView } from "../../../src/player-view";
import { IS_TV } from "../../../src/tv";

/**
 * Oynatıcı rotası — yüzeyin kendisi `src/player-view.tsx` içinde.
 *
 * Rota yalnızca parametreleri çözer ve bölüm geçişini yönlendirmeye bağlar. Ekran hata
 * sınırıyla sarılır: bir çizim hatası uygulamayı kapatmaz, kullanıcıya "yeniden dene" kalır.
 */
export default function PlayerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ animeId: string; episode: string }>();
  const animeId = Number(params.animeId);
  const episode = Number(params.episode);

  if (!Number.isFinite(animeId) || !Number.isFinite(episode)) {
    return (
      <ErrorBoundary label="Bölüm bilgisi okunamadı. Geri dönüp yeniden dene.">
        <PlayerView animeId={0} episode={1} onClose={() => router.back()} tv={IS_TV} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary label="Oynatıcı açılamadı. Geri dönüp yeniden dene.">
      <PlayerView
        animeId={animeId}
        episode={episode}
        tv={IS_TV}
        onClose={() => router.back()}
        onChangeEpisode={(next) => {
          if (next < 1) return router.back();
          router.replace(`/izle/${animeId}/${next}`);
        }}
        onOpenDetail={() => router.push(`/anime/${animeId}`)}
      />
    </ErrorBoundary>
  );
}
