import { BrandLockup } from "@/components/brand/BrandMark";

interface MaintenanceScreenProps {
  title?: string;
  message?: string | null;
}

/**
 * Bakım modunda gösterilen tek ekran. Navbar, alt çubuk, duyurular ve tüm etkileşimli arayüz
 * AppShell tarafından gizlenir; burada marka, başlık ve bakım mesajı kalır.
 *
 * Yönetici girişi bağlantısı bilinçli olarak yok: bakım ekranı yönetim giriş kapısı değil,
 * ziyaretçiye durumu anlatan sade bir duraktır. Yönetim oturumu zaten `/giris` adresinden açılır.
 */
export function MaintenanceScreen({ title = "Kısa bir ara", message }: MaintenanceScreenProps) {
  return (
    <section
      aria-label="Bakım modu"
      className="relative mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center gap-7 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-70 [background:radial-gradient(60%_45%_at_50%_32%,var(--accent),transparent_72%)]"
      />

      <BrandLockup />

      <div className="flex flex-col items-center gap-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <span className="relative flex size-1.5" aria-hidden="true">
            <span className="absolute inset-0 animate-ping rounded-full bg-primary/70" />
            <span className="relative size-1.5 rounded-full bg-primary" />
          </span>
          Bakım modu
        </span>

        <h1 className="text-balance text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>

        <p className="max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[0.95rem]">
          {message?.trim() ||
            "Yayını bir süreliğine durdurduk. Kısa bir çalışmanın ardından kaldığımız yerden devam edeceğiz."}
        </p>
      </div>

      <div className="h-px w-12 bg-border" aria-hidden="true" />

      <p className="max-w-xs text-xs leading-relaxed text-muted-foreground/80">
        Bu süre boyunca hesabın, listelerin ve izleme geçmişin olduğu gibi korunur. Bakım
        tamamlandığında sayfayı yenilemen yeterli.
      </p>
    </section>
  );
}
