/**
 * Onboarding'de sunulan tür listesi.
 *
 * `value` alanı katalogdaki AniList tür adıyla BİREBİR aynı olmalı: öneri motoru
 * `anime.genres` dizisiyle karşılaştırır. `label` yalnızca arayüzde gösterilir.
 *
 * Ecchi/Hentai bilinçli olarak listede yok: onboarding bir yetişkinlik kapısı değildir ve
 * güvenli mod bu türleri zaten filtreler.
 */
export interface GenreOption {
  value: string;
  label: string;
  hint: string;
}

export const GENRE_OPTIONS: readonly GenreOption[] = [
  { value: "Action", label: "Aksiyon", hint: "Dövüş, mücadele, yüksek tempo" },
  { value: "Adventure", label: "Macera", hint: "Yeni dünyalar, uzun yolculuklar" },
  { value: "Comedy", label: "Komedi", hint: "Güldüren, hafif hikâyeler" },
  { value: "Drama", label: "Dram", hint: "Duygusal, karakter odaklı" },
  { value: "Fantasy", label: "Fantastik", hint: "Büyü, ejderha, başka dünyalar" },
  { value: "Horror", label: "Korku", hint: "Gerilim ve ürkütücü atmosfer" },
  { value: "Mahou Shoujo", label: "Mahou Shoujo", hint: "Sihirli kız hikâyeleri" },
  { value: "Mecha", label: "Mecha", hint: "Robotlar, dev makineler" },
  { value: "Music", label: "Müzik", hint: "Gruplar, sahneler, performans" },
  { value: "Mystery", label: "Gizem", hint: "Sırlar ve çözülmeyi bekleyen davalar" },
  { value: "Psychological", label: "Psikolojik", hint: "Zihin oyunları, ağır temalar" },
  { value: "Romance", label: "Romantik", hint: "Aşk ve ilişki hikâyeleri" },
  { value: "Sci-Fi", label: "Bilim Kurgu", hint: "Gelecek, teknoloji, uzay" },
  { value: "Slice of Life", label: "Günlük Yaşam", hint: "Sakin, hayattan kesitler" },
  { value: "Sports", label: "Spor", hint: "Takım ruhu, turnuvalar" },
  { value: "Supernatural", label: "Doğaüstü", hint: "Ruhlar, yokai, olağanüstü güçler" },
  { value: "Thriller", label: "Gerilim", hint: "Nefes kesen, yüksek riskli" },
] as const;

export const MAX_PREFERRED_GENRES = 8;

const ALLOWED = new Set(GENRE_OPTIONS.map((option) => option.value));

export function genreLabel(value: string): string {
  return GENRE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

/**
 * İstemciden gelen tür listesini doğrular.
 *
 * Geçersiz bir değer varsa `null` döner (istek reddedilir) — sessizce temizlemek, kullanıcının
 * seçmediği bir zevki kaydetmek olurdu. Tekrarlar birleştirilir; liste boş olabilir (atla).
 */
export function normalizePreferredGenres(input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  const seen = new Set<string>();
  for (const item of input) {
    if (typeof item !== "string") return null;
    const trimmed = item.trim();
    if (!ALLOWED.has(trimmed)) return null;
    seen.add(trimmed);
  }
  if (seen.size > MAX_PREFERRED_GENRES) return null;
  return [...seen];
}
