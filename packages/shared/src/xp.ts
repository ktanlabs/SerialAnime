export type XpLevel = number;

/** Seviye eğrisi: `xpForLevel(n)` = n. seviyeye ulaşmak için gereken TOPLAM XP. Sabit, saf fonksiyon. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(100 * level ** 1.5);
}

export interface LevelProgress {
  level: XpLevel;
  totalXp: number;
  /** Bu seviyenin başındaki XP. */
  currentLevelXp: number;
  /** Bir sonraki seviyeye geçmek için gereken XP. */
  nextLevelXp: number;
  /** Bu seviye içindeki ilerleme (0–1). */
  progress: number;
}

const MAX_LEVEL_SEARCH = 1000;

/** Toplam XP'den seviyeyi ve seviye içi ilerlemeyi hesaplar. XP asla harcanmaz, yalnızca birikir. */
export function levelFromXp(totalXp: number): LevelProgress {
  const xp = Math.max(0, Math.trunc(totalXp));

  let level = 1;
  while (level < MAX_LEVEL_SEARCH && xpForLevel(level + 1) <= xp) level += 1;

  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = nextLevelXp - currentLevelXp;
  const progress = span <= 0 ? 1 : (xp - currentLevelXp) / span;

  return { level, totalXp: xp, currentLevelXp, nextLevelXp, progress: Math.min(Math.max(progress, 0), 1) };
}

/** Türkçe biçim: 12.450 gibi binlik ayraçlı. */
export function formatXp(value: number): string {
  return new Intl.NumberFormat("tr-TR").format(Math.trunc(value));
}
