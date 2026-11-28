import Link from "next/link";
import { Compass, ListVideo, Lock } from "lucide-react";
import { ButtonLink, Page, PageHeader } from "@/components/ui/kit";

/**
 * Liste 404'ü — kök 404 yerine liste bağlamında konuşur.
 *
 * Özel bir liste adresi paylaşıldığında karşı taraf 404 görür; bunun "silinmiş"
 * değil "yalnızca sahibine açık" olabileceği burada açıkça yazılır.
 */
export default function ListNotFound() {
  return (
    <Page width="default" className="gap-5">
      <PageHeader
        eyebrow="Liste · Bulunamadı"
        title="Bu liste açılmıyor"
        description="Liste silinmiş, bağlantı eski olabilir ya da liste yalnızca sahibine açık. Özel listeler başkalarına 404 olarak görünür."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/listelerim/listeler" size="sm" icon={ListVideo}>
              Listelerime dön
            </ButtonLink>
            <ButtonLink href="/anime" variant="secondary" size="sm" icon={Compass}>
              Kataloğa göz at
            </ButtonLink>
          </div>
        }
      />

      <div className="glass-card flex items-start gap-3 px-4 py-3.5 sm:px-5">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground/6 text-muted-foreground"
          aria-hidden="true"
        >
          <Lock className="size-4" />
        </span>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Bağlantı sana aitse listeyi{" "}
          <Link href="/listelerim/listeler" className="font-medium text-foreground underline underline-offset-2">
            listelerinden
          </Link>{" "}
          açıp herkese açık yapabilirsin; o zaman adres herkeste çalışır.
        </p>
      </div>
    </Page>
  );
}
