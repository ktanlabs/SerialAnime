import { localDayKey, type Result } from "./core";

export interface LevelProgress {
  level: number;
  totalXp: number;
  currentXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  percent: number;
  progress: number;
}

export function levelFromXp(totalXp: number): LevelProgress {
  const xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let threshold = 0;
  let step = 100;
  while (xp >= threshold + step && level < 100) {
    threshold += step;
    level += 1;
    step = Math.round(100 + (level - 1) * 50);
  }
  const xpIntoLevel = xp - threshold;
  const progress = Math.min(1, xpIntoLevel / step);
  const percent = Math.round(progress * 100);
  return { level, totalXp: xp, currentXp: xp, nextLevelXp: threshold + step, xpIntoLevel, xpForNextLevel: step, percent, progress };
}

export function formatXp(value: number): string {
  return `${new Intl.NumberFormat("tr-TR").format(Math.max(0, Math.floor(value)))} XP`;
}

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";
export type BadgeSymbol =
  | "spark"
  | "heart"
  | "quill"
  | "star"
  | "moon"
  | "book"
  | "wave"
  | "bolt"
  | "flame"
  | "crown"
  | "sakura"
  | "eye"
  | "compass"
  | "ribbon";

export interface BadgeDefinition {
  id: string;
  name: string;
  title: string;
  description: string;
  rarity: BadgeRarity;
  symbol: BadgeSymbol;
  event: string;
  threshold: number;
  rewardXp: number;
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  { id: "first_episode", name: "İlk Bölüm", title: "İlk Bölüm", description: "İlk bölümünü izle.", rarity: "common", symbol: "spark", event: "episode_watched", threshold: 1, rewardXp: 25 },
  { id: "ten_episodes", name: "Hızlı Başlangıç", title: "Hızlı Başlangıç", description: "10 bölüm izle.", rarity: "rare", symbol: "bolt", event: "episode_watched", threshold: 10, rewardXp: 75 },
  { id: "first_post", name: "Topluluk Sesi", title: "Topluluk Sesi", description: "İlk gönderini paylaş.", rarity: "common", symbol: "quill", event: "post_created", threshold: 1, rewardXp: 25 },
  { id: "first_comment", name: "Yorumcu", title: "Yorumcu", description: "İlk yorumunu yaz.", rarity: "common", symbol: "heart", event: "comment_created", threshold: 1, rewardXp: 20 },
  { id: "streak_7", name: "7 Gün Serisi", title: "7 Gün Serisi", description: "Üst üste 7 gün anime izle.", rarity: "rare", symbol: "flame", event: "streak_week", threshold: 1, rewardXp: 100 },
  { id: "first_invite", name: "Davetkar", title: "Davetkar", description: "Bir arkadaşını davet et.", rarity: "epic", symbol: "crown", event: "invite_redeemed", threshold: 1, rewardXp: 150 },
];

export function getBadgeDefinition(id: string): BadgeDefinition | undefined {
  return BADGE_DEFINITIONS.find((b) => b.id === id);
}

export const QUEST_KINDS = ["onboarding", "daily", "weekly", "seasonal"] as const;
export type QuestKind = (typeof QUEST_KINDS)[number];
export type QuestEvent = "episode_watched" | "post_created" | "comment_created" | "rating_given" | "list_created" | "follow_created" | "invite_redeemed";

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  kind: QuestKind;
  event: QuestEvent;
  target: number;
  rewardXp: number;
  rewardCredits: number;
}

export const QUEST_DEFINITIONS: QuestDefinition[] = [
  { id: "daily_watch_1", title: "Bugün 1 Bölüm", description: "Günün en az bir bölümünü tamamla.", kind: "daily", event: "episode_watched", target: 1, rewardXp: 25, rewardCredits: 10 },
  { id: "daily_comment_1", title: "Bir Yorum Yaz", description: "Toplulukta bir tartışmaya katıl.", kind: "daily", event: "comment_created", target: 1, rewardXp: 15, rewardCredits: 5 },
  { id: "weekly_watch_5", title: "Haftalık Maraton", description: "Bu hafta 5 bölüm izle.", kind: "weekly", event: "episode_watched", target: 5, rewardXp: 100, rewardCredits: 40 },
  { id: "onboarding_post_1", title: "İlk Paylaşım", description: "İlk topluluk gönderini oluştur.", kind: "onboarding", event: "post_created", target: 1, rewardXp: 50, rewardCredits: 25 },
];

export function questsForEvent(event: QuestEvent): QuestDefinition[] {
  return QUEST_DEFINITIONS.filter((q) => q.event === event);
}

export function periodKeyFor(kind: QuestKind, now: Date = new Date()): string | null {
  if (kind === "onboarding") return null;
  if (kind === "daily") return now.toISOString().slice(0, 10);
  if (kind === "seasonal") {
    const m = now.getUTCMonth() + 1;
    const s = m <= 3 ? "Q1" : m <= 6 ? "Q2" : m <= 9 ? "Q3" : "Q4";
    return `${now.getUTCFullYear()}-${s}`;
  }
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function advanceQuestProgress(
  quest: QuestDefinition,
  current: { progress: number; completedAt: string | null },
  nowIso: string,
): { progress: number; completedAt: string | null } {
  if (current.completedAt !== null) return current;
  const progress = Math.min(quest.target, current.progress + 1);
  return { progress, completedAt: progress >= quest.target ? nowIso : null };
}

export const MARKET_ITEM_KINDS = [
  "avatar_frame",
  "profile_banner",
  "profile_background",
  "profile_effect",
  "profile_gradient",
  "name_effect",
  "name_font",
  "profile_plaque",
  "animated_badge",
  "badge_showcase_slot",
  "avatar",
] as const;

export type MarketItemKind = (typeof MARKET_ITEM_KINDS)[number];

export const MARKET_ITEM_KIND_LABELS: Record<MarketItemKind, string> = {
  avatar_frame: "Avatar Çerçevesi",
  profile_banner: "Profil Kapağı",
  profile_background: "Arka Plan",
  profile_effect: "Profil Efekti",
  profile_gradient: "Kapak Gradyanı",
  name_effect: "İsim Efekti",
  name_font: "İsim Yazı Tipi",
  profile_plaque: "Ünvan Plakası",
  animated_badge: "Rozet Süsü",
  badge_showcase_slot: "Rozet Vitrin Yuvasi",
  avatar: "Avatar",
};

export const MARKET_SHELF_KINDS: MarketItemKind[] = [...MARKET_ITEM_KINDS];

export type MarketRarity = "common" | "rare" | "epic" | "mythic";
export const MARKET_RARITY_ORDER: Record<MarketRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  mythic: 3,
};
export const MARKET_RARITY_LABELS: Record<MarketRarity, string> = {
  common: "Yaygın",
  rare: "Nadir",
  epic: "Epik",
  mythic: "Efsane",
};

export interface MarketItemDefinition {
  id: string;
  title: string;
  name: string;
  description: string;
  kind: MarketItemKind;
  rarity: MarketRarity;
  price: number;
  priceCredits: number;
  value: string;
  collection: string;
}

export const MARKET_ITEMS: MarketItemDefinition[] = [
  { id: "frame_sakura", title: "Sakura Çerçevesi", name: "Sakura Çerçevesi", description: "Profiline yumuşak pembe bir çerçeve ekler.", kind: "avatar_frame", rarity: "rare", price: 150, priceCredits: 150, value: "sakura", collection: "sakura" },
  { id: "plaque_night_owl", title: "Gece Kuşu", name: "Gece Kuşu", description: "İsminin yanında görünür.", kind: "profile_plaque", rarity: "common", price: 80, priceCredits: 80, value: "night_owl", collection: "classic" },
];

export function getMarketItem(id: string): MarketItemDefinition | undefined {
  return MARKET_ITEMS.find((item) => item.id === id);
}

export function planPurchase(
  itemId: string,
  balance: number,
  alreadyOwned: boolean,
): Result<{ item: MarketItemDefinition; cost: number; priceCredits: number; nextBalance: number }, "not_found" | "already_owned" | "insufficient_credits"> {
  const item = getMarketItem(itemId);
  if (!item) return { ok: false, error: "not_found" };
  if (alreadyOwned) return { ok: false, error: "already_owned" };
  if (balance < item.priceCredits) return { ok: false, error: "insufficient_credits" };
  return { ok: true, value: { item, cost: item.priceCredits, priceCredits: item.priceCredits, nextBalance: balance - item.priceCredits } };
}

export const INVITE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;
export const INVITE_REWARD = {
  xp: 100,
  credits: 50,
  inviterXp: 100,
  inviterCredits: 50,
  inviteeXp: 50,
  inviteeCredits: 25,
} as const;

export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, INVITE_CODE_LENGTH);
}

export function isValidInviteCodeFormat(code: string): boolean {
  const normalized = normalizeInviteCode(code);
  return normalized.length === INVITE_CODE_LENGTH && [...normalized].every((c) => INVITE_CODE_ALPHABET.includes(c));
}

export function applyOptimisticDelta<T extends Record<K, number>, K extends keyof T>(
  state: T,
  key: K,
  prev: boolean,
  next: boolean,
): T {
  const delta = prev === next ? 0 : next ? 1 : -1;
  return { ...state, [key]: Math.max(0, state[key] + delta) };
}

/* ---------- Streak ---------- */

export const STREAK_TIME_ZONE = "Europe/Istanbul";

export interface StreakDay {
  day: string;
  weekday: string;
  active: boolean;
  today: boolean;
}

export interface StreakSummary {
  current: number;
  longest: number;
  totalDays: number;
  todayActive: boolean;
  atRisk: boolean;
  week: StreakDay[];
}

export type StreakState = "new" | "active" | "at-risk" | "broken";

export interface StreakWelcomePayload {
  day: string;
  summary: StreakSummary;
  state: StreakState;
  nextMilestoneIn: number;
}

export interface StreakWelcomeResponse {
  show: boolean;
  welcome: StreakWelcomePayload | null;
}

export function streakDayKey(now: Date = new Date()): string {
  return localDayKey(now, STREAK_TIME_ZONE);
}

export function shiftStreakDayKey(dayKey: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return dayKey;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays));
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS_TR = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

export function buildStreakWeek(today: string, activeDays: Set<string>): StreakDay[] {
  const out: StreakDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = shiftStreakDayKey(today, -i);
    const d = new Date(`${day}T12:00:00Z`);
    const weekday = WEEKDAYS_TR[d.getUTCDay()] ?? "";
    out.push({ day, weekday, active: activeDays.has(day), today: i === 0 });
  }
  return out;
}

export function streakState(summary: Pick<StreakSummary, "current" | "todayActive" | "atRisk" | "totalDays">): StreakState {
  if (summary.todayActive && summary.current > 0) return "active";
  if (summary.atRisk) return "at-risk";
  if (summary.totalDays === 0) return "new";
  return "broken";
}

export function streakMilestoneIn(current: number): number {
  const next = (Math.floor(Math.max(0, current) / 7) + 1) * 7;
  return Math.max(1, next - Math.max(0, current));
}

export function longestConsecutiveRun(days: Iterable<string>): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of sorted) {
    if (prev && shiftStreakDayKey(prev, 1) === day) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = day;
  }
  return best;
}

/* ---------- Wrapped ---------- */

export interface MonthRange {
  periodKey: string;
  start: Date;
  end: Date;
}

const MONTHS_TR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export function monthLabelTr(periodKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(periodKey);
  if (!match) return periodKey;
  const year = match[1]!;
  const monthIdx = Number(match[2]) - 1;
  return `${MONTHS_TR[monthIdx] ?? match[2]} ${year}`;
}

export function monthRangeFor(periodKey: string): MonthRange {
  const match = /^(\d{4})-(\d{2})$/.exec(periodKey);
  const year = match ? Number(match[1]) : new Date().getUTCFullYear();
  const month = match ? Math.min(12, Math.max(1, Number(match[2]))) : 1;
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return { periodKey, start, end };
}

export interface WrappedWindow {
  periodKey: string;
  label: string;
  isOpen: boolean;
  open: boolean;
  opensAt: Date;
  closesAt: Date;
  msUntilOpen: number;
  msRemaining: number;
}

export function wrappedWindow(now: Date = new Date()): WrappedWindow {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const prevDate = new Date(Date.UTC(year, month - 1, 1));
  const periodKey = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, "0")}`;
  const opensAt = new Date(Date.UTC(year, month, 1));
  const closesAt = new Date(Date.UTC(year, month + 1, 1));
  const msRemaining = Math.max(0, closesAt.getTime() - now.getTime());
  return {
    periodKey,
    label: monthLabelTr(periodKey),
    isOpen: true,
    open: true,
    opensAt,
    closesAt,
    msUntilOpen: 0,
    msRemaining,
  };
}
