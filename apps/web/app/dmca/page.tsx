import type { Metadata } from "next";
import { Copyright, ExternalLink, Scale } from "lucide-react";
import { DmcaForm } from "@/components/legal/DmcaForm";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { PageHeader, Panel } from "@/components/ui/kit";
import { COPYRIGHT } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Telif Hakkı ve DMCA",
  description: "Telif hakkı içerik kaldırma talebi gönder.",
};

export default function DmcaPage() {
  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Telif"
        title="Telif Hakkı Bildirimi"
        description="Hak sahibiysen içerik kaldırma talebini bu formdan iletebilirsin."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel className="p-4 sm:p-5">
            <h2 className="font-display text-lg font-bold tracking-tight">Telif Hakkı Bildirim Formu</h2>
            <p className="mt-0.5 text-sm text-muted">Formu eksiksiz doldur; talebin sıraya alınır.</p>
            <div className="mt-4">
              <DmcaForm />
            </div>
          </Panel>

          <Panel padded={false} className="overflow-hidden">
            <LegalDocument doc={COPYRIGHT} currentHref="/dmca" />
          </Panel>
        </div>

        <aside className="flex flex-col gap-2.5" aria-label="Telif bilgileri">
          <Panel className="flex items-start gap-2.5 text-sm text-muted">
            <Scale className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p>Talepler yönetim ekibi tarafından incelenir; hatalı bildirimler reddedilebilir.</p>
          </Panel>
          <Panel className="flex items-start gap-2.5 text-sm text-muted">
            <Copyright className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p>Platform yalnızca tanıtım amaçlı künye bilgisi barındırır; yayın akışı sunmaz.</p>
          </Panel>
          <a
            href="https://www.dmca.com/faq"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 px-1 text-sm font-semibold text-accent hover:underline"
          >
            DMCA hakkında
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        </aside>
      </div>
    </div>
  );
}
