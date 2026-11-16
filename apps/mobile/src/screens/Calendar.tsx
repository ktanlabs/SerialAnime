import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import { api, Poster, PosterSkeleton, SEASON_OPTIONS, seasonLabel, useQuery } from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Chip } from "@serialanime/app-core";
import { EmptyState } from "@serialanime/app-core";
import { ErrorState, Screen, Section } from "../components/ui";

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  if (isToday) return "Bugün";
  const tomorrow = new Date(today.getTime() + 86_400_000);
  if (date.toDateString() === tomorrow.toDateString()) return "Yarın";
  return date.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Takvim: sitenin `/takvim` sayfasıyla aynı iki kaynak — seçili sezonun kataloğu ve
 * yaklaşan iki haftanın yayın programı (`airingSchedule`).
 */
export function CalendarScreen() {
  const now = new Date();
  const [season, setSeason] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);

  const key = `calendar:${season ?? "current"}:${year ?? "current"}`;
  const { data, error, loading, refresh } = useQuery(key, () => api.calendar(season, year), { maxAgeMs: 120_000 });

  const activeSeason = data?.selected.season ?? season ?? "";
  const activeYear = data?.selected.year ?? year ?? now.getFullYear();

  function shift(delta: number) {
    const current = data?.selected ?? { season: "WINTER", year: now.getFullYear() };
    const index = Math.max(0, SEASON_OPTIONS.findIndex((option) => option.value === current.season));
    let nextIndex = index + delta;
    let nextYear = current.year;
    if (nextIndex < 0) {
      nextIndex = SEASON_OPTIONS.length - 1;
      nextYear -= 1;
    } else if (nextIndex >= SEASON_OPTIONS.length) {
      nextIndex = 0;
      nextYear += 1;
    }
    setSeason(SEASON_OPTIONS[nextIndex]!.value);
    setYear(nextYear);
  }

  const groups = new Map<string, NonNullable<typeof data>["airing"]>();
  for (const entry of data?.airing ?? []) {
    const key = new Date(entry.airingAt).toDateString();
    const bucket = groups.get(key) ?? [];
    bucket.push(entry);
    groups.set(key, bucket);
  }

  return (
    <Screen>
      <AppBar title="Takvim" back />

      <div className="season-picker">
        <button type="button" className="icon-btn press" aria-label="Önceki sezon" onClick={() => shift(-1)}>
          <ChevronLeft size={18} />
        </button>
        <strong>
          {seasonLabel(activeSeason) || "Sezon"} {activeYear || ""}
        </strong>
        <button type="button" className="icon-btn press" aria-label="Sonraki sezon" onClick={() => shift(1)}>
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="chips chips--scroll">
        {SEASON_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            active={activeSeason === option.value}
            onClick={() => {
              setSeason(option.value);
              setYear(activeYear);
            }}
          >
            {option.label}
          </Chip>
        ))}
      </div>

      {error && !data ? <ErrorState error={error} onRetry={refresh} /> : null}
      {loading && !data ? <p className="muted">Takvim yükleniyor…</p> : null}

      {data ? (
        <>
          <Section title="Yayın programı">
            {data.airing.length === 0 ? (
              <EmptyState icon={<CalendarClock size={22} />} title="Yakında bölüm yok" description="Bu aralıkta planlanmış yayın bulunmuyor." />
            ) : (
              <div className="schedule">
                {[...groups.entries()].map(([day, entries]) => (
                  <div key={day} className="schedule__day">
                    <h3>{dayLabel(entries[0]!.airingAt)}</h3>
                    <ul>
                      {entries.map((entry) => (
                        <li key={`${entry.animeId}-${entry.episode}-${entry.airingAt}`}>
                          <Link to={`/anime/${entry.slug}`} className="schedule__row press">
                            <span className="schedule__time tabular">{timeLabel(entry.airingAt)}</span>
                            <span className="schedule__cover">
                              {entry.coverUrl ? <img src={entry.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                            </span>
                            <span className="schedule__title">
                              <strong>{entry.title}</strong>
                              <small>{entry.episode}. bölüm</small>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title={`${seasonLabel(data.selected.season)} ${data.selected.year} sezonu`}>
            {data.items.length === 0 ? (
              <EmptyState title="Sezon kaydı yok" description="Bu sezon için katalogda kayıt bulunmuyor." />
            ) : (
              <div className="grid">
                {data.items.map((item) => (
                  <Link key={item.id} to={`/anime/${item.slug}`} className="grid__cell press">
                    <Poster item={item} size="grid" />
                  </Link>
                ))}
              </div>
            )}
          </Section>
        </>
      ) : loading ? (
        <div className="grid">
          {Array.from({ length: 6 }, (_, index) => (
            <PosterSkeleton key={index} size="grid" />
          ))}
        </div>
      ) : null}
    </Screen>
  );
}
