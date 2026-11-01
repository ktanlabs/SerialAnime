import { ImageResponse } from "next/og";
import { monthLabelTr } from "@serialanime/shared";
import { getOrComputeWrapped } from "@/lib/engagement/wrapped";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { SITE_URL } from "@/lib/core/site";

export const dynamic = "force-dynamic";

const SITE_HOST = new URL(SITE_URL).host;
const PERIOD_RE = /^\d{4}-\d{2}$/;

interface Context {
  params: Promise<{ period: string }>;
}

/**
 * Paylaşılabilir 9:16 Wrapped kartı (yalnızca hesap sahibi indirebilir — bkz. ADR 0011).
 * DOĞRULANMADI: `next/og` `ImageResponse`'un bu Next.js sürümünde Node çalışma zamanında (Edge
 * belirtilmeden) çalışıp çalışmadığı bu ortamda denenemedi.
 */
export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return new Response("unauthorized", { status: 401 });

  const { period } = await context.params;
  if (!PERIOD_RE.test(period)) return new Response("invalid_period", { status: 400 });

  const summary = await getOrComputeWrapped(user.id, period);
  if (!summary) return new Response("not_found", { status: 404 });

  const topTitle = summary.topAnime[0]?.title ?? null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: "linear-gradient(160deg, #12101d 0%, #1c1830 60%, #2a1f45 100%)",
          color: "#fff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 32, opacity: 0.75 }}>SerialAnime Wrapped</span>
          <span style={{ fontSize: 48, fontWeight: 700, marginTop: 8 }}>{monthLabelTr(summary.periodKey)}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <Stat label="İzlenen bölüm" value={String(summary.episodesWatched)} />
          <Stat label="İzleme süresi" value={`${summary.hoursWatched} saat`} />
          {summary.topGenre ? <Stat label="En çok izlenen tür" value={summary.topGenre} /> : null}
          {topTitle ? <Stat label="Bu ayın favorisi" value={topTitle} /> : null}
          <Stat label="Seri" value={`${summary.streakDays} gün`} />
          <Stat label="Kazanılan XP" value={String(summary.xpEarned)} />
        </div>

        <span style={{ fontSize: 24, opacity: 0.6 }}>{SITE_HOST}</span>
      </div>
    ),
    { width: 1080, height: 1920 },
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <span style={{ fontSize: 26, opacity: 0.7 }}>{label}</span>
      <span style={{ fontSize: 56, fontWeight: 700 }}>{value}</span>
    </div>
  );
}
