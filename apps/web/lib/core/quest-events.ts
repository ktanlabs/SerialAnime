"use client";

/** Bir görev olayı sunucuda işlendikten hemen sonra kutlama kontrolünü tetikler. */
export const QUEST_CHECK_EVENT = "serialanime:quest-check";

export function requestQuestCheck(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(QUEST_CHECK_EVENT));
}
