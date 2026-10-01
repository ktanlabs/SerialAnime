import { fail, ok, type Result } from "./result";

export const REPORT_TARGET_TYPES = ["post", "comment", "user", "list"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  "spam",
  "harassment",
  "hate_speech",
  "sexual_content",
  "spoiler_unmarked",
  "impersonation",
  "copyright",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam",
  harassment: "Taciz veya zorbalık",
  hate_speech: "Nefret söylemi",
  sexual_content: "Cinsel içerik",
  spoiler_unmarked: "İşaretlenmemiş spoiler",
  impersonation: "Taklit hesap",
  copyright: "Telif hakkı ihlali",
  other: "Diğer",
};

export const REPORT_STATUSES = ["pending", "actioned", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_NOTE_MAX = 500;

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === "string" && (REPORT_REASONS as readonly string[]).includes(value);
}

export function isReportTargetType(value: unknown): value is ReportTargetType {
  return typeof value === "string" && (REPORT_TARGET_TYPES as readonly string[]).includes(value);
}

export type ReportNoteError = "too_long";

export function validateReportNote(input: string): Result<string | null, ReportNoteError> {
  const cleaned = input.trim();
  if (cleaned.length === 0) return ok(null);
  if (Array.from(cleaned).length > REPORT_NOTE_MAX) return fail("too_long");
  return ok(cleaned);
}

export type ResolveAction = "dismiss" | "remove_content";

export function nextStatusFor(action: ResolveAction): ReportStatus {
  return action === "dismiss" ? "dismissed" : "actioned";
}
