import type { Metadata } from "next";
import { Rocket, Sparkles, Tag } from "lucide-react";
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
        description="Neyin değiştiğini buradan takip et. Yeni sürümler otomatik olarak buraya düşer."
      />

      {failed ? (
        <Callout tone="danger">Sürüm notları şu an yüklenemiyor. Biraz sonra tekrar dene.</Callout>
      ) : releases.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="Henüz yayınlanmış bir sürüm yok"
          description="İlk güncelleme yayınlandığında burada görünecek."
        />
      ) : (
        <div className="relative">
          <ol className="flex flex-col gap-4">
            {releases.map((release, index) => (
              <li key={release.id} className="relative pl-6">
                <span
                  className={cnDot(index === 0)}
                  aria-hidden="true"
                />
                <article className="rounded-surface border bg-card p-4 shadow-surface sm:p-5">
                  <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="grid size-8 place-items-center rounded-control bg-primary/10 text-primary">
                      <Tag className="size-4" aria-hidden="true" />
                    </span>
                    <h2 className="text-base font-bold tracking-[-0.02em]">{release.label}</h2>
                    {index === 0 ? (
                      <Badge tone="accent">
                        <Sparkles className="size-3" aria-hidden="true" />
                        En yeni
                      </Badge>
                    ) : null}
                    <span className="ml-auto text-xs text-muted-foreground">
                      <LocalTime iso={release.publishedAt} mode="datetime" />
                    </span>
                  </header>

                  {release.notes.length > 0 ? (
                    <ul className="mt-3 flex flex-col gap-1.5 text-sm">
                      {release.notes.map((note) => (
                        <li key={note} className="flex gap-2.5 leading-relaxed">
                          <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                          <span className="text-foreground/90">{note}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">Bu sürüm için not eklenmemiş.</p>
                  )}
                </article>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Page>
  );
}

function cnDot(isNew: boolean) {
  return (
    "absolute left-0 top-3 grid size-3 place-items-center rounded-full border-2 border-background " +
    (isNew ? "bg-primary" : "bg-muted-foreground/40")
  );
}