import type { Metadata } from "next";
import { Copyright, ExternalLink, FileText, Scale, ShieldCheck } from "lucide-react";
import { DmcaForm } from "@/components/legal/DmcaForm";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { PageHeader, Panel } from "@/components/ui/kit";
import { COPYRIGHT } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Telif Hakkı ve DMCA",
  description: "Telif hakkı içerik kaldırma talebi gönder.",
};

const HELP_ITEMS = [
  {
    icon: Scale,
    title: "İnceleme süreci",
    text: "Talepler yönetim ekibi tarafından incelenir; hatalı veya eksik bildirimler reddedilebilir.",
  },
  {
    icon: Copyright,
    title: "Platformun rolü",
    text: "Platform yalnızca tanıtım amaçlı künye bilgisi barındırır; yayın akışı sunmaz.",
  },
  {
    icon: ShieldCheck,
    title: "Kişisel veriler",
    text: "İletişim bilgilerin yalnızca talebi değerlendirmek için kullanılır, üçüncü taraflarla paylaşılmaz.",
  },
] as const;

export default function DmcaPage() {
  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Telif"
        title="Telif Hakkı Bildirimi"
        description="Hak sahibiysen içerik kaldırma talebini bu formdan iletebilirsin."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <Panel className="min-w-0">
          <div className="flex items-start gap-3 border-b border-border/60 pb-3.5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted/60 text-primary ring-1 ring-foreground/8"
              aria-hidden="true"
            >
              <FileText className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight">Bildirim formu</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Formu eksiksiz doldur; talebin sıraya alınır.</p>
            </div>
          </div>
          <div className="mt-4">
            <DmcaForm />
          </div>
        </Panel>

        <aside className="flex min-w-0 flex-col gap-3" aria-label="Telif bilgileri">
          <div className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/20 ring-1 ring-foreground/8">
            {HELP_ITEMS.map((item) => (
              <div key={item.title} className="flex items-start gap-2.5 px-3.5 py-3">
                <span
                  className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-muted/70 text-primary ring-1 ring-foreground/8"
                  aria-hidden="true"
                >
                  <item.icon className="size-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              </div>
            ))}
          </div>

          <a
            href="https://www.dmca.com/faq"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 self-start rounded-md px-1 py-0.5 text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            DMCA hakkında
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </aside>
      </div>

      <section aria-label="Telif hakkı metni" className="border-t border-border/60 pt-5">
        <LegalDocument doc={COPYRIGHT} currentHref="/dmca" hideHeader />
      </section>
    </div>
  );
}
