import { Compass } from "lucide-react";
import { ButtonLink } from "@/components/ui/kit";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center gap-3 py-16 text-center">
      <span className="accent-gradient grid size-14 place-items-center rounded-2xl text-accent-fg shadow-card">
        <Compass className="size-7" aria-hidden="true" />
      </span>
      <p className="eyebrow mt-2">404</p>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Bu sayfa bulunamadı</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Aradığın adres taşınmış ya da hiç var olmamış olabilir. Adresi kontrol edebilir veya aramaya
        dönebilirsin.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <ButtonLink href="/">Ana sayfaya dön</ButtonLink>
        <ButtonLink href="/anime" variant="secondary">
          Animelere göz at
        </ButtonLink>
      </div>
    </div>
  );
}
