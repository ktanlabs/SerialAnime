import { isSafeHref } from "./markdown";

/** Site genelindeki duyuru çubuğu girdisinin doğrulaması (saf, testli). */
export const ANNOUNCEMENT_TONES = ["info", "warning"] as const;
export type AnnouncementTone = (typeof ANNOUNCEMENT_TONES)[number];

export interface AnnouncementInput {
  message: string;
  tone: AnnouncementTone;
  linkHref: string | null;
  linkLabel: string | null;
  endsAt: Date | null;
}

export type AnnouncementError = "invalid_message" | "invalid_tone" | "invalid_link" | "invalid_end";
export type AnnouncementResult = { ok: true; value: AnnouncementInput } | { ok: false; error: AnnouncementError };

export function validateAnnouncementInput(input: Record<string, unknown>, now: Date = new Date()): AnnouncementResult {
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (message.length < 3 || message.length > 200) return { ok: false, error: "invalid_message" };

  const tone = input.tone === undefined || input.tone === "" ? "info" : input.tone;
  if (typeof tone !== "string" || !(ANNOUNCEMENT_TONES as readonly string[]).includes(tone)) return { ok: false, error: "invalid_tone" };

  const href = typeof input.linkHref === "string" ? input.linkHref.trim() : "";
  const label = typeof input.linkLabel === "string" ? input.linkLabel.trim() : "";
  if (href !== "" && (!isSafeHref(href) || label.length === 0 || label.length > 40)) return { ok: false, error: "invalid_link" };
  if (href === "" && label !== "") return { ok: false, error: "invalid_link" };

  let endsAt: Date | null = null;
  if (typeof input.endsAt === "string" && input.endsAt.trim() !== "") {
    endsAt = new Date(input.endsAt);
    if (Number.isNaN(endsAt.getTime()) || endsAt.getTime() <= now.getTime()) return { ok: false, error: "invalid_end" };
  }

  return { ok: true, value: { message, tone: tone as AnnouncementTone, linkHref: href || null, linkLabel: href ? label : null, endsAt } };
}
