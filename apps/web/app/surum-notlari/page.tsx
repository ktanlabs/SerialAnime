import type { Metadata } from "next";
import { Rocket, Sparkles } from "lucide-react";
import { LocalTime } from "@/components/calendar/LocalTime";
import { Badge, Callout, EmptyState, PageHeader, Panel } from "@/components/ui/kit";
import { listReleases, type ReleaseView } from "@/lib/system/releases";

export const metadata: Metadata = {
  title: "Sürüm Notları",
  description: "SerialAnime'de yayınlanan güncellemeler ve değişiklikler.",
};
export const dynamic = "force-dynamic";

export default async function ReleaseNotesPage() {
  let releases: ReleaseView[] = [];
  let failed = false;
  try {
    releases = await listReleases();
  } catch {
    failed = true;
  }

  return (
    <div className="flex flex-col gap-5 py-5">
      <PageHeader
        eyebrow="SerialAnime"
        title="Sürüm Notları"
        description="Neyin değiştiğini buradan takip et."
      />

      {failed ? (
        <Callout tone="danger">Sürüm notları şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : releases.length === 0 ? (
        <EmptyState icon={Rocket} title="Henüz yayınlanmış bir sürüm yok" description="İlk güncelleme yayınlandığında burada görünecek." />
      ) : (
        <ol className="relative flex flex-col gap-3 border-l border-line pl-5">
          {releases.map((release, index) => (
            <li key={release.id} className="relative">
              <span
                className="absolute -left-[1.6rem] top-5 size-2.5 rounded-full bg-accent ring-4 ring-[var(--bg)]"
                aria-hidden="true"
              />
              <Panel>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold tracking-tight">{release.label}</h2>
                  {index === 0 ? (
                    <Badge tone="accent">
                      <Sparkles className="size-3" aria-hidden="true" />
                      En yeni
                    </Badge>
                  ) : null}
                  <span className="ml-auto text-xs text-muted-foreground">
                    <LocalTime iso={release.publishedAt} mode="datetime" />
                  </span>
                </div>
                {release.notes.length > 0 ? (
                  <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                    {release.notes.map((note) => (
                      <li key={note} className="flex gap-2">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                        <span className="leading-relaxed">{note}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">Bu sürüm için not eklenmemiş.</p>
                )}
              </Panel>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
