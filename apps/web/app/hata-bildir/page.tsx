import type { Metadata } from "next";
import { ClipboardList, Lightbulb, ShieldCheck } from "lucide-react";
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
        <Panel className="p-4 sm:p-5">
          <BugReportForm referrerPath={referrerPath} />
        </Panel>

        <aside className="flex flex-col gap-2.5" aria-label="Bildirim ipuçları">
          <Panel padded={false} className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <Lightbulb className="size-4 text-accent" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold">İyi bir bildirim</h2>
            </div>
            <ul className="flex flex-col gap-2 p-4 text-sm text-muted-foreground">
              {TIPS.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p>
              Bildirimin yalnızca yönetim ekibine görünür. Kişisel verilerini forma eklemene gerek yok.
            </p>
          </Panel>

          <Panel className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <ClipboardList className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p>Güvenlik açığı mı buldun? Ayrıntıları herkese açık yazmadan bu formdan bildir.</p>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
