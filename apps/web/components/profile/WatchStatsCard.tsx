import Link from "next/link";
import { BarChart3, Clock3, Heart, Layers, ListVideo, Star, Tags } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { GENRE_LABELS, labelOf } from "@serialanime/shared";
import { cn } from "@/lib/core/cn";
import type { WatchStats } from "@/lib/profile/stats";

interface WatchStatsCardProps {
  stats: WatchStats;
  /** Kendi profilinde boş durum çağrısı ve kütüphane bağlantısı gösterilir. */
  isSelf?: boolean;
  className?: string;
}

function formatHours(hours: number): string {
  if (hours >= 100) return Math.round(hours).toLocaleString("tr-TR");
  return hours.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
}

interface Cell {
  icon: LucideIcon;
  label: string;
  value: string;
  /** Değerin altında küçük açıklama. */
  hint?: string;
}

/**
 * İzleme istatistikleri — tek yüzey, kutusuz hücreler.
 * Her sayı kendi kutusunda değil, ortak zeminde durur; ayrımı etiket ve değer kurar.
 */
export function WatchStatsCard({ stats, isSelf = false, className }: WatchStatsCardProps) {
  const hasAny = stats.episodesWatched > 0 || stats.animeStarted > 0 || stats.completedAnime > 0;

  if (!hasAny) {
    if (!isSelf) return null;
    return (
      <section className={cn("rounded-surface bg-muted/40 px-4 py-3.5", className)}>
        <p className="kicker mb-1 flex items-center gap-1.5">
          <BarChart3 className="size-3.5" aria-hidden="true" />
          İzleme istatistikleri
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          İlk bölümü izlediğinde burada bölüm sayın, toplam süren ve favori türün görünür.
        </p>
      </section>
    );
  }

  const cells: Cell[] = [
    {
      icon: ListVideo,
      label: "İzlenen bölüm",
      value: stats.episodesWatched.toLocaleString("tr-TR"),
      hint: stats.animeStarted > 0 ? `${stats.animeStarted.toLocaleString("tr-TR")} seride` : undefined,
    },
    {
      icon: Clock3,
      label: "İzleme süresi",
      value: `${formatHours(stats.hoursWatched)} sa`,
      hint: stats.hoursWatched > 0 ? `${Math.round(stats.hoursWatched * 60).toLocaleString("tr-TR")} dakika` : undefined,
    },
    {
      icon: Layers,
      label: "Tamamlanan seri",
      value: stats.completedAnime.toLocaleString("tr-TR"),
    },
    {
      icon: Star,
      label: stats.ratedCount > 0 ? `${stats.ratedCount.toLocaleString("tr-TR")} puan ortalaması` : "Puan ortalaması",
      value: stats.averageRating === null ? "—" : `${stats.averageRating.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}/5`,
      hint: stats.averageRating === null ? "Henüz puan vermedin" : undefined,
    },
    {
      icon: Heart,
      label: "Beğenilen anime",
      value: stats.likedCount.toLocaleString("tr-TR"),
    },
    {
      icon: Tags,
      label: "Favori tür",
      value: stats.topGenre ? (labelOf(GENRE_LABELS, stats.topGenre) ?? stats.topGenre) : "—",
      hint: stats.topGenre ? "En çok bölüm izlenen" : undefined,
    },
  ];

  return (
    <section aria-label="İzleme istatistikleri" className={cn("rounded-surface bg-muted/40", className)}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5">
        <p className="kicker flex items-center gap-1.5">
          <BarChart3 className="size-3.5" aria-hidden="true" />
          İzleme istatistikleri
        </p>
        {isSelf ? (
          <Link href="/listelerim" className="press text-xs font-semibold text-primary hover:underline">
            Kütüphanem
          </Link>
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 px-4 py-3.5 sm:grid-cols-3">
        {cells.map((cell) => (
          <div key={cell.label} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-[0.7rem] font-medium text-muted-foreground">
              <cell.icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{cell.label}</span>
            </dt>
            <dd className="mt-0.5 truncate text-[1.15rem] leading-tight font-semibold tabular-nums">
              {cell.value}
            </dd>
            {cell.hint ? (
              <dd className="truncate text-[0.68rem] text-muted-foreground">{cell.hint}</dd>
            ) : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
