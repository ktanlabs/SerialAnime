/**
 * Seçilebilir profil resimleri. Görseller `public/avatars` altında 256×256 WebP olarak
 * saklanır (AniList karakter görsellerinden üretildi); dış istek yapılmaz, hızlı yüklenir.
 */

import { EXTRA_AVATAR_OPTIONS } from "./avatars-extra";

export interface AvatarOption {
  /** Stabil anahtar: `user.image` alanına `/avatars/<key>.<uzantı>` olarak yazılır. */
  key: string;
  name: string;
  src: string;
}

const BASE_AVATAR_OPTIONS: readonly AvatarOption[] = [
  { key: "127691", name: "Satoru Gojou", src: "/avatars/127691.webp" },
  { key: "45627", name: "Levi", src: "/avatars/45627.webp" },
  { key: "40", name: "Luffy Monkey", src: "/avatars/40.webp" },
  { key: "27", name: "Killua Zoldyck", src: "/avatars/27.webp" },
  { key: "40882", name: "Eren Yeager", src: "/avatars/40882.webp" },
  { key: "62", name: "Zoro Roronoa", src: "/avatars/62.webp" },
  { key: "417", name: "Lelouch Lamperouge", src: "/avatars/417.webp" },
  { key: "88572", name: "Emilia", src: "/avatars/88572.webp" },
  { key: "71", name: "L Lawliet", src: "/avatars/71.webp" },
  { key: "87275", name: "Ken Kaneki", src: "/avatars/87275.webp" },
  { key: "40881", name: "Mikasa Ackerman", src: "/avatars/40881.webp" },
  { key: "89334", name: "Arataka Reigen", src: "/avatars/89334.webp" },
  { key: "422", name: "Guts", src: "/avatars/422.webp" },
  { key: "126824", name: "Maomao", src: "/avatars/126824.webp" },
  { key: "176754", name: "Frieren", src: "/avatars/176754.webp" },
  { key: "34470", name: "Kurisu Makise", src: "/avatars/34470.webp" },
  { key: "10138", name: "Thorfinn Karlsefni", src: "/avatars/10138.webp" },
  { key: "137080", name: "Makima", src: "/avatars/137080.webp" },
  { key: "14", name: "Itachi Uchiha", src: "/avatars/14.webp" },
  { key: "85", name: "Kakashi Hatake", src: "/avatars/85.webp" },
  { key: "35252", name: "Rintarou Okabe", src: "/avatars/35252.webp" },
  { key: "127212", name: "Yuuji Itadori", src: "/avatars/127212.webp" },
  { key: "127222", name: "Mai Sakurajima", src: "/avatars/127222.webp" },
  { key: "130102", name: "Denji", src: "/avatars/130102.webp" },
] as const;

/** Hazır avatarlar: 24 elle seçilmiş klasik + AniList favorilerinden 74 karakter. */
export const AVATAR_OPTIONS: readonly AvatarOption[] = [...BASE_AVATAR_OPTIONS, ...EXTRA_AVATAR_OPTIONS];

const BY_SRC = new Map(AVATAR_OPTIONS.map((option) => [option.src, option]));

/** Yol (`/avatars/...`) seçeneklerden birine aitse döndürür. */
export function avatarBySrc(src: string | null | undefined): AvatarOption | null {
  if (!src) return null;
  return BY_SRC.get(src) ?? null;
}
