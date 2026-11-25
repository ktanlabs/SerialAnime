import type { Metadata } from "next";
import { Rocket, Sparkles } from "lucide-react";
import { LocalTime } from "@/components/calendar/LocalTime";
import { Badge, Callout, EmptyState, Page, PageHeader } from "@/components/ui/kit";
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
    <Page className="gap-5 sm:gap-6">
      <PageHeader
        eyebrow="Güncellemeler"
        title="Sürüm Notları"
        description="Neyin değiştiğini buradan takip et."
      />

      {failed ? (
        <Callout tone="danger">Sürüm notları şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : releases.length === 0 ? (
        <EmptyState icon={Rocket} title="Henüz yayınlanmış bir sürüm yok" description="İlk güncelleme yayınlandığında burada görünecek." />
      ) : (
        <ol className="divide-y divide-border/60 overflow-hidden rounded-xl bg-muted/20 ring-1 ring-foreground/8">
          {releases.map((release, index) => (
            <li key={release.id} className="flex flex-col gap-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="text-base font-semibold tracking-[-0.02em]">{release.label}</h2>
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
                <ul className="flex flex-col gap-1.5 text-sm">
                  {release.notes.map((note) => (
                    <li key={note} className="flex gap-2.5 leading-relaxed">
                      <span className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      <span className="text-foreground/90">{note}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Bu sürüm için not eklenmemiş.</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}
