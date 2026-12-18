/**
 * Oynatıcı kaynak yardımcıları: akış yanıtının biçimi, sağlık yoklaması ve küçük biçimlendiriciler.
 *
 * Bileşenden ayrı durur; hepsi saf (DOM'a dokunmayan) fonksiyonlardır ve sunucu yanıtının tek
 * kaynak tanımını burada tutar.
 */

export interface ApiSource {
  url: string;
  type: "hls" | "file";
  quality: string | null;
  server: string | null;
  foreign?: boolean;
}

export interface ApiSubtitle {
  url: string;
  label: string;
  lang: string;
}

export interface StreamResponse {
  provider?: string;
  sources?: ApiSource[];
  subtitles?: ApiSubtitle[];
  expiresAt?: string;
  /** Köprü kaynak çözerken `"pending"` döner (202). */
  status?: string;
  error?: string;
  /** Türkçe kaynak yok: yabancı dilli kaynak servis edildi, altyazı oynatıcıdan açılır. */
  foreign?: boolean;
}

export interface IntroData {
  intro: { start: number; end: number } | null;
  song: { title: string; artist?: string | null; album?: string | null; spotifyUrl: string } | null;
}

/**
 * Kaynak yoklaması: çalışan kaynak bulunur bulunmaz oynatma başlar, ölü sunucular için
 * harcanan toplam süre `PROBE_TIMEOUT_MS` ile sınırlıdır (kullanıcı uzun beklemez).
 */
export const PROBE_TIMEOUT_MS = 3_000;

/** Yükleme katmanındaki tek metin. Aşama ayrıntısı kullanıcıya gösterilmez. */
export const LOADING_COPY = "Kaynak bulunuyor";

/** Köprü kaynağı çözerken yoklama: 25 × 3 sn ≈ 75 saniye (daha fazla bekletmek yerine hata). */
export const POLL_INTERVAL_MS = 3_000;
export const MAX_RESOLVE_ATTEMPTS = 25;

export const ERROR_COPY: Record<string, string> = {
  player_unconfigured: "Video kaynağı bağlanmamış. Sunucuda PLAYER_GITHUB_TOKEN tanımlı olmalı.",
  bridge_unavailable: "Kaynak çözücü başlatılamadı. Birkaç dakika sonra tekrar dene.",
  no_source: "Bu bölüm için Türkçe ya da yabancı kaynak bulunamadı. Biraz sonra tekrar dene.",
  forbidden: "Bu bölümü izlemek için yaş doğrulaması gerekiyor.",
  // 451: hak sahibi talebiyle kaldırıldı (bkz. stream_blocks).
  dmca_blocked: "Bu içerik hak sahibinin talebiyle kaldırıldı.",
  invalid_request: "Bölüm bilgisi geçersiz.",
  not_found: "Bölüm bulunamadı.",
};

/**
 * Tüm kaynakları AYNI ANDA yoklar ve en hızlı yanıt vereni listenin başına alır; kalanlar yedek
 * olarak durur. Sırayla denemek ilk kaynağın ağ hatasında 6 saniyeye kadar bekletiyordu.
 */
export async function orderSourcesByHealth(list: ApiSource[]): Promise<ApiSource[]> {
  const results = await Promise.all(
    list.map(async (source, index) => {
      const started = performance.now();
      try {
        const response = await fetch(source.url, {
          cache: "no-store",
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        });
        void response.body?.cancel().catch(() => undefined);
        return { index, ok: response.ok, ms: performance.now() - started };
      } catch {
        return { index, ok: false, ms: Number.POSITIVE_INFINITY };
      }
    }),
  );
  const alive = results
    .filter((item) => item.ok)
    .sort((left, right) => left.ms - right.ms)
    .map((item) => item.index);
  const dead = results.filter((item) => !item.ok).map((item) => item.index);
  return [...alive, ...dead]
    .map((index) => list[index])
    .filter((source): source is ApiSource => source !== undefined);
}

/** Şarkı adı bulunamadığında doğrudan Spotify aramasını açan adres. */
export function spotifySearchUrl(title: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} opening theme`)}`;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
