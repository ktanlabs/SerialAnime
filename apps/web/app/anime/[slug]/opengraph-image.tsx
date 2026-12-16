import { ImageResponse } from "next/og";
import { parseAnimeSlugId } from "@serialanime/shared";
import { findAnimeByAnilistId } from "@/lib/catalog/catalog";
import { fetchImageDataUrl, readLogoDataUrl } from "@/lib/og/card-assets";
import { SITE_NAME } from "@/lib/core/site";

export const alt = "Anime paylaşım kartı";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function AnimeOpengraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const id = parseAnimeSlugId(slug);
  const anime = id !== null ? await findAnimeByAnilistId(id).catch(() => null) : null;
  if (!anime || anime.isAdult) return new Response("Not found", { status: 404 });

  const [cover, logo] = await Promise.all([
    fetchImageDataUrl(anime.coverUrl),
    readLogoDataUrl(),
  ]);
  const meta = [
    anime.seasonYear ? String(anime.seasonYear) : null,
    anime.episodes ? `${anime.episodes} bölüm` : null,
    anime.averageScore ? `%${anime.averageScore} puan` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background: "#0b0b0f",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "radial-gradient(800px 560px at 8% -12%, rgba(236,72,153,0.36), transparent 62%), radial-gradient(700px 520px at 102% 112%, rgba(99,102,241,0.3), transparent 64%)",
          }}
        />
        {cover ? (
          <img
            src={cover}
            alt=""
            width={1200}
            height={630}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.28,
              filter: "blur(18px)",
              transform: "scale(1.15)",
            }}
          />
        ) : null}

        <div
          style={{
            position: "relative",
            display: "flex",
            width: "100%",
            height: "100%",
            padding: "56px 64px",
            gap: 56,
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {logo ? (
                <img src={logo} alt="" width={44} height={44} style={{ borderRadius: 12, background: "#fff" }} />
              ) : null}
              <span style={{ display: "flex", fontSize: 26, fontWeight: 800, color: "#ffffff", letterSpacing: "-0.02em" }}>
                Serial<span style={{ color: "#f472b6" }}>Anime</span>
              </span>
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 34,
                fontSize: 68,
                lineHeight: 1.06,
                fontWeight: 800,
                letterSpacing: "-0.035em",
                color: "#ffffff",
                maxWidth: 700,
              }}
            >
              {anime.displayTitle}
            </div>

            {meta ? (
              <div style={{ display: "flex", marginTop: 22, fontSize: 26, color: "rgba(255,255,255,0.72)" }}>
                {meta}
              </div>
            ) : null}

            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 34 }}>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "10px 20px",
                  borderRadius: 999,
                  background: "#f472b6",
                  color: "#180711",
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                İzlemek için dokun
              </span>
              <span style={{ display: "flex", fontSize: 20, color: "rgba(255,255,255,0.45)" }}>
                serialanime
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              width: 320,
              height: 456,
              borderRadius: 28,
              overflow: "hidden",
              flexShrink: 0,
              background: "linear-gradient(160deg, #2a1630, #14111c)",
              border: "1px solid rgba(255,255,255,0.16)",
              boxShadow: "0 34px 80px rgba(0,0,0,0.55)",
            }}
          >
            {cover ? (
              <img src={cover} alt="" width={320} height={456} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", color: "#f472b6", fontSize: 64, fontWeight: 800 }}>
                SA
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    size,
  );
}