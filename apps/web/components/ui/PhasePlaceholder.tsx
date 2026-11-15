import { cn } from "@/lib/core/cn";

interface PhasePlaceholderProps {
  title: string;
  description?: string;
  phase: number;
  className?: string;
}

/**
 * Faz 0 iskeleti: henüz geliştirilmemiş bölümler için dürüst boş durum.
 * Sahte veri gösterilmez; bölüm, ilgili faz tamamlanınca gerçek içerikle değişir.
 */
export function PhasePlaceholder({ title, description, phase, className }: PhasePlaceholderProps) {
  return (
    <section
      className={cn("rounded-card border border-dashed border-line bg-surface p-5", className)}
    >
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      <p className="mt-3 text-sm text-muted-foreground">Bu bölüm Faz {phase}&apos;de açılacak.</p>
    </section>
  );
}
