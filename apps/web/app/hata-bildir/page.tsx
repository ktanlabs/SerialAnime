import type { Metadata } from "next";
import { Bug, ClipboardList, Lightbulb, ShieldCheck } from "lucide-react";
import { BugReportForm } from "@/components/legal/BugReportForm";
import { PageHeader, Panel } from "@/components/ui/kit";

export const metadata: Metadata = { title: "Hata Bildir", robots: { index: false, follow: false } };

interface PageProps {
  searchParams: Promise<{ sayfa?: string }>;
}

const TIPS = [
  "Hatanın hangi sayfada olduğunu ve ne yaptığını yaz.",
  "Beklediğin sonuçla gerçekte olanı ayrı ayrı anlat.",
  "Ekran görüntüsü varsa bağlantısını ekle.",
  "Mümkünse tarayıcı ve cihaz bilgisini belirt.",
] as const;

const NOTES = [
  {
    icon: ShieldCheck,
    text: "Bildirimin yalnızca yönetim ekibine görünür. Kişisel verilerini forma eklemene gerek yok.",
  },
  {
    icon: ClipboardList,
    text: "Güvenlik açığı mı buldun? Ayrıntıları herkese açık yazmadan bu formdan bildir.",
  },
] as const;

/** `?sayfa=/anime/x` ile geliniyorsa (ör. hata sayfasındaki bağlantı) o yol rapora otomatik eklenir. */
export default async function BugReportPage({ searchParams }: PageProps) {
  const { sayfa } = await searchParams;
  const referrerPath = sayfa && sayfa.startsWith("/") && sayfa.length <= 300 ? sayfa : null;

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="Yardım"
        title="Hata Bildir"
        description="Karşılaştığın sorunu bize ilet. Giriş yapman gerekmez."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <Panel className="min-w-0">
          <div className="flex items-start gap-3 border-b border-border/60 pb-3.5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted/60 text-primary ring-1 ring-foreground/8"
              aria-hidden="true"
            >
              <Bug className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight">Bildirim formu</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Sorunu kısa ve net anlat; formu göndermen yeterli.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <BugReportForm referrerPath={referrerPath} />
          </div>
        </Panel>

        <aside className="flex min-w-0 flex-col gap-3" aria-label="Bildirim ipuçları">
          <section className="rounded-xl bg-muted/25 py-3.5 ring-1 ring-foreground/8">
            <h2 className="flex items-center gap-2 px-3.5 text-sm font-semibold">
              <Lightbulb className="size-4 text-primary" aria-hidden="true" />
              İyi bir bildirim
            </h2>
            <ol className="mt-2.5 flex flex-col gap-2 px-3.5">
              {TIPS.map((tip, index) => (
                <li key={tip} className="flex gap-2 text-sm">
                  <span className="pt-px text-xs font-semibold tabular-nums text-muted-foreground/70">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="leading-relaxed text-muted-foreground">{tip}</span>
                </li>
              ))}
            </ol>
          </section>

          <div className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/20 ring-1 ring-foreground/8">
            {NOTES.map((note) => (
              <p key={note.text} className="flex items-start gap-2.5 px-3.5 py-3 text-sm text-muted-foreground">
                <note.icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="leading-relaxed">{note.text}</span>
              </p>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
