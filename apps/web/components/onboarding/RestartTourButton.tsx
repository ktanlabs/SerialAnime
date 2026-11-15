"use client";

import { Compass } from "lucide-react";
import { startTour } from "@/components/onboarding/OnboardingTour";

/** Profildeki başlangıç kartından site turunu yeniden açar. */
export function RestartTourButton() {
  return (
    <button
      type="button"
      onClick={startTour}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-accent/40 hover:text-accent"
    >
      <Compass className="size-3.5" aria-hidden="true" />
      Site turunu başlat
    </button>
  );
}
