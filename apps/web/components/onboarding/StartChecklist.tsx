import Link from "next/link";
import { Check, ChevronRight, Sparkles } from "lucide-react";
import { cn } from "@/lib/core/cn";
import { RestartTourButton } from "@/components/onboarding/RestartTourButton";

export interface StartStep {
  title: string;
  description: string;
  href: string;
  done: boolean;
}

/**
 * "Başlangıç adımları" kartı: yeni kullanıcının ilk beş dakikada yapması gerekenler.
 * Durumlar sunucuda hesaplanır (avatar, durum cümlesi, liste, XP).
 */
export function StartChecklist({ steps }: { steps: StartStep[] }) {
  const done = steps.filter((step) => step.done).length;
  const percent = steps.length === 0 ? 100 : Math.round((done / steps.length) * 100);
  const allDone = steps.length === 0 || done === steps.length;

  // Yüzde yüz tamamlanan kart bir daha görünmez; kullanıcıya kalıcı bir "kurulum" yükü kalmaz.
  if (allDone) return null;

  return (
    <section
      aria-label="Başlangıç adımları"
      className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Başlangıç
          </p>
          <h2 className="mt-0.5 font-display text-lg font-bold tracking-tight">SerialAnime&apos;yi kur</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {`${done}/${steps.length} adım tamamlandı — birkaç dakikada kurulumu bitir.`}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className="font-display text-2xl font-bold tabular-nums">{percent}%</span>
          <RestartTourButton />
        </div>
      </div>

      <div className="h-1.5 w-full bg-surface-2" aria-hidden="true">
        <div className="h-full accent-gradient transition-[width]" style={{ width: `${percent}%` }} />
      </div>

      <ol className="divide-y divide-line">
        {steps.map((step) => (
          <li key={step.title}>
            <Link
              href={step.href}
              className={cn(
                "group flex items-center gap-3 px-4 py-3 transition-colors sm:px-5",
                step.done ? "hover:bg-success/[0.06]" : "hover:bg-surface-2/70",
              )}
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold",
                  step.done ? "bg-success text-white" : "border border-dashed border-line-strong text-muted-foreground",
                )}
                aria-hidden="true"
              >
                {step.done ? <Check className="size-3.5" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-semibold", step.done && "text-muted-foreground line-through decoration-success/60")}>
                  {step.title}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{step.description}</span>
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
