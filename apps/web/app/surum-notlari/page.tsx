import type { Metadata } from "next";
import { LocalTime } from "@/components/calendar/LocalTime";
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
    <div className="flex flex-col gap-4 py-5">
      <h1 className="font-display text-3xl font-bold tracking-tight">Sürüm Notları</h1>

      {failed ? (
        <p role="status" className="rounded-card border border-line bg-surface p-4 text-sm text-muted">
          Sürüm notları şu an yüklenemiyor. Biraz sonra tekrar dene.
        </p>
      ) : releases.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-surface p-4 text-sm text-muted">Henüz yayınlanmış bir sürüm yok.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {releases.map((release) => (
            <li key={release.id} className="rounded-card border border-line bg-surface p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">{release.label}</h2>
                <span className="text-xs text-muted">
                  <LocalTime iso={release.publishedAt} mode="datetime" />
                </span>
              </div>
              {release.notes.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                  {release.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">Bu sürüm için not eklenmemiş.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
