/**
 * Oynatıcı sözleşmeleri (Modül 3). Kaynak-bağımsızdır: birlikte izleme, ilerleme kaydı ve
 * "intro atla" bu arayüzler üzerinden çalışır. Buraya yalnızca KULLANIM HAKKI olan kaynaklar bağlanır:
 * her `ResolvedEpisode`, hakkı gösteren `license` bilgisini taşımak ZORUNDADIR.
 */

export type PlayableSource =
  | { kind: "youtube"; videoId: string }
  | { kind: "hls"; url: string }
  /** Kendi barındırılan ya da lisanslı doğrudan dosya (MP4/WebM). Her tarayıcıda çalışır. */
  | { kind: "file"; url: string };

export interface SubtitleTrack {
  language: string; // BCP 47, ör. "tr"
  label: string;
  url: string;
}

export interface SkipMarkers {
  introStartSec: number;
  introEndSec: number;
  outroStartSec?: number;
}

export interface SourceLicense {
  /** Hakkı veren taraf (ör. yayıncı/telif sahibi). */
  holder: string;
  /** Hakkı belgeleyen kayıt (sözleşme/izin referansı). Boş olamaz. */
  proof: string;
}

export interface ResolvedEpisode {
  providerId: string;
  source: PlayableSource;
  subtitles: SubtitleTrack[];
  skip?: SkipMarkers;
  license: SourceLicense;
}

export interface EpisodeRef {
  animeId: number;
  anilistId: number;
  episode: number;
}

/** Bir kaynak sağlayıcı: verilen bölüm için oynatılabilir bir kaynak döndürür ya da null. */
export interface VideoProvider {
  id: string;
  label: string;
  resolve(ref: EpisodeRef): Promise<ResolvedEpisode | null>;
}

export type PlayerEvent = "play" | "pause" | "seek" | "ended" | "timeupdate";

/** Tarayıcıdaki oynatıcıyı saran ortak yüzey (YouTube, HLS...). Birlikte izleme bunun üzerinden senkronlanır. */
export interface PlayerAdapter {
  play(): Promise<void>;
  pause(): void;
  seek(seconds: number): void;
  getTime(): number;
  getDuration(): number;
  on(event: PlayerEvent, listener: () => void): () => void;
  destroy(): void;
}
