import Link from "next/link";
import { Mail, RefreshCw, Wrench } from "lucide-react";
import { SITE_NAME, SITE_URL } from "@/lib/core/site";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
}

/** Bakım modu ekranı: ziyaretçi yönetim izni olmadan siteyi kullanırken görür. */
export function MaintenanceScreen({ title = "Bakım yapıyoruz", message }: MaintenanceScreenProps) {
  return (
    <section
      aria-label="Bakım modu"
      className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center gap-5 py-12 text-center"
    >
      <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent" aria-hidden="true">
        <Wrench className="size-6" />
      </span>

      <div>
        <p className="eyebrow justify-center">Kısa bir ara</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
          {message?.trim()
            ? message
            : `${SITE_NAME} üzerinde kısa bir bakım var. Birkaç dakika içinde yeniden burada olacağız; izleme geçmişin ve listelerin güvende.`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <a
          href={SITE_URL}
          className="accent-gradient inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-accent-fg shadow-card"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Yeniden dene
        </a>
        <Link
          href="/hata-bildir"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-muted transition-colors hover:text-fg"
        >
          <Mail className="size-4" aria-hidden="true" />
          Sorun mu var?
        </Link>
      </div>

      <p className="text-xs text-muted">Yönetim ekibi bu süre boyunca siteye normal şekilde erişebilir.</p>
    </section>
  );
}
