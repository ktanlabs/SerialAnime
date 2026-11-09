import type { Metadata } from "next";
import { DmcaForm } from "@/components/legal/DmcaForm";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { COPYRIGHT } from "@/lib/legal/documents";

export const metadata: Metadata = {
  title: "Telif Hakkı ve DMCA",
  description: "Telif hakkı içerik kaldırma talebi gönder.",
};

export default function DmcaPage() {
  return (
    <div className="flex flex-col">
      <LegalDocument doc={COPYRIGHT} currentHref="/dmca" />
      <section className="flex flex-col gap-3 pb-8" aria-labelledby="dmca-form-title">
        <h2 id="dmca-form-title" className="font-display text-2xl font-bold tracking-tight">
          Telif Hakkı Bildirim Formu
        </h2>
        <DmcaForm />
      </section>
    </div>
  );
}
