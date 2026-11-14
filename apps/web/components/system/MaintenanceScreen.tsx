import { Wrench } from "lucide-react";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
}

/**
 * Bakım modunda gösterilen tek ekran. Navbar, alt çubuk, duyurular ve tüm etkileşimli arayüz
 * AppShell tarafından gizlenir; burada yalnızca başlık ve bakım mesajı kalır.
 */
export function MaintenanceScreen({ title = "Bakımdayız", message }: MaintenanceScreenProps) {
  return (
    <section
      aria-label="Bakım modu"
      className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center gap-4 text-center"
    >
      <span className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent" aria-hidden="true">
        <Wrench className="size-6" />
      </span>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="max-w-md text-sm leading-relaxed text-muted sm:text-base">
        {message?.trim() || "Kısa bir bakım çalışması yapıyoruz. Çok yakında yeniden buradayız."}
      </p>
    </section>
  );
}
