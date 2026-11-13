import { ImageResponse } from "next/og";
import { monthLabelTr } from "@serialanime/shared";
import { getLiveWrapped } from "@/lib/engagement/wrapped";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { SITE_URL } from "@/lib/core/site";

export const dynamic = "force-dynamic";

const SITE_HOST = new URL(SITE_URL).host;
const PERIOD_RE = /^\d{4}-\d{2}$/;

interface Context {
  params: Promise<{ period: string }>;
}

/**
 * Paylaşılabilir 9:16 Wrapped kartı: tüm istatistikler + site adresi.
 * Yalnızca hesap sahibi indirebilir (bkz. ADR 0011). `?indir=1` dosya indirmeye zorlar.
 */
export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return new Response("unauthorized", { status: 401 });

  const { period } = await context.params;
  if (!PERIOD_RE.test(period)) return new Response("invalid_period", { status: 400 });

  const summary = await getLiveWrapped(user.id, period);
  if (!summary) return new Response("not_found", { status: 404 });

  const topTitles = summary.topAnime.map((anime) => anime.title).slice(0, 3);
  const weekday =
    summary.mostActiveWeekday !== null
      ? ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"][summary.mostActiveWeekday]
      : null;

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(160deg, #0B0D14 0%, #1A1430 55%, #2C1E46 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 28, letterSpacing: 8, opacity: 0.55 }}>SERIALANIME</span>
          <span style={{ fontSize: 76, fontWeight: 800, marginTop: 14, lineHeight: 1 }}>
            {monthLabelTr(summary.periodKey)}
          </span>
          <span style={{ fontSize: 52, fontWeight: 700, opacity: 0.8, marginTop: 4 }}>Wrapped</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 32 }}>
          <Stat label="BÖLÜM" value={String(summary.episodesWatched)} />
          <Stat label="SAAT" value={String(summary.hoursWatched).replace(".", ",")} />
          <Stat label="XP" value={String(summary.xpEarned)} />
          {summary.topGenre ? <Stat label="TÜR" value={summary.topGenre} /> : null}
          <Stat label="SERİ" value={`${summary.streakDays} gün`} />
          {weekday ? <Stat label="EN AKTİF GÜN" value={weekday} /> : null}
        </div>

        {topTitles.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ fontSize: 24, letterSpacing: 4, opacity: 0.55 }}>BU AYIN FAVORİLERİ</span>
            {topTitles.map((title, index) => (
              <span key={title} style={{ fontSize: 34, fontWeight: 600, opacity: 0.95 }}>
                {index + 1}. {title}
              </span>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex" }} />
        )}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              padding: "16px 30px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.12)",
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            {SITE_HOST}
          </span>
          <span style={{ fontSize: 22, opacity: 0.5 }}>serialanime&#39;de izle</span>
        </div>
      </div>
    ),
    { width: 1080, height: 1920 },
  );

  const download = new URL(request.url).searchParams.get("indir") === "1";
  if (!download) return image;

  const headers = new Headers(image.headers);
  headers.set("Content-Disposition", `attachment; filename="serialanime-wrapped-${period}.png"`);
  return new Response(image.body, { status: 200, headers });
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 400 }}>
      <span style={{ fontSize: 24, letterSpacing: 3, opacity: 0.55 }}>{label}</span>
      <span style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.1 }}>{value}</span>
    </div>
  );
}
