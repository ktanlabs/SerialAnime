export type AnimeFormat = "TV" | "TV_SHORT" | "MOVIE" | "OVA" | "ONA" | "SPECIAL" | "MUSIC";
export type AnimeStatus = "FINISHED" | "RELEASING" | "ONGOING" | "UPCOMING" | "NOT_YET_RELEASED" | "CANCELLED" | "HIATUS" | "UNKNOWN";
export type Season = "WINTER" | "SPRING" | "SUMMER" | "FALL";

/** Yerel arayüz tercihleri (cihaza özel). Hesap verisi sunucudan gelir. */
export interface Prefs {
  theme: "light" | "dark" | "amoled";
  /** Vurgu renginin OKLCH açısı — sitedeki Ayarlar > Görünüm ile aynı. */
  accentHue: number;
  fontScale: "small" | "normal" | "large";
  motion: "full" | "calm";
  dataSaver: boolean;
  searchHistory: string[];
  /** İlk açılış tanıtımı görüldü mü. */
  onboarded: boolean;
}
