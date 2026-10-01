import { fail, ok, type Result } from "./result";

export const BUG_REPORT_STATUSES = ["open", "triaged", "resolved", "wont_fix"] as const;
export type BugReportStatus = (typeof BUG_REPORT_STATUSES)[number];

export const BUG_TITLE_MAX = 120;
export const BUG_DESCRIPTION_MAX = 3000;

export interface BugReportInput {
  title: string;
  description: string;
  pageUrl: string;
}

export type BugReportError = "title_required" | "title_too_long" | "description_required" | "description_too_long";

export function validateBugReport(input: BugReportInput): Result<BugReportInput, BugReportError> {
  const title = input.title.trim();
  if (title.length === 0) return fail("title_required");
  if (Array.from(title).length > BUG_TITLE_MAX) return fail("title_too_long");

  const description = input.description.trim();
  if (description.length === 0) return fail("description_required");
  if (Array.from(description).length > BUG_DESCRIPTION_MAX) return fail("description_too_long");

  return ok({ title, description, pageUrl: input.pageUrl.trim() });
}

export const BUG_REPORT_ERROR_MESSAGES: Record<BugReportError, string> = {
  title_required: "Kısa bir başlık yaz.",
  title_too_long: `Başlık en fazla ${BUG_TITLE_MAX} karakter olabilir.`,
  description_required: "Sorunu kısaca anlat.",
  description_too_long: `Açıklama en fazla ${BUG_DESCRIPTION_MAX} karakter olabilir.`,
};
