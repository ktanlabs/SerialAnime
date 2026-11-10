import type { Metadata } from "next";
import { Rocket } from "lucide-react";
import { LocalTime } from "@/components/calendar/LocalTime";
import { EmptyState, PageHeader, Panel } from "@/components/ui/kit";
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
      <PageHeader eyebrow="SerialAnime" title="Sürüm Notları" description="Neyin değiştiğini buradan takip et." />

      {failed ? (
        <p role="status" className="rounded-[var(--radius-card)] border border-line bg-surface p-4 text-sm text-muted">
          Sürüm notları şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : releases.length === 0 ? (
        <EmptyState icon={Rocket} title="Henüz yayınlanmış bir sürüm yok" description="İlk güncelleme yayınlandığında burada görünecek." />
      ) : (
        <ol className="relative flex flex-col gap-3 border-l border-line pl-5">
          {releases.map((release) => (
            <li key={release.id} className="relative">
              <span
                className="absolute -left-[1.6rem] top-4 size-2.5 rounded-full bg-accent ring-4 ring-[var(--bg)]"
                aria-hidden="true"
              />
              <Panel>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-bold">{release.label}</h2>
                  <span className="text-xs text-muted">
                    <LocalTime iso={release.publishedAt} mode="datetime" />
                  </span>
                </div>
                {release.notes.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                    {release.notes.map((note) => (
                      <li key={note} className="flex gap-2">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">Bu sürüm için not eklenmemiş.</p>
                )}
              </Panel>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
