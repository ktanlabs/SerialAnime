import { REPORT_STATUSES, type ReportStatus } from "@serialanime/shared";

export function isReportStatusParam(value: string): value is ReportStatus {
  return (REPORT_STATUSES as readonly string[]).includes(value);
}
