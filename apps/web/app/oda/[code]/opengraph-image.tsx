import { ImageResponse } from "next/og";
import { eq, db, schema } from "@serialanime/db";
import { findRoom, normalizeCode } from "@/lib/rooms/rooms";
import { fetchImageDataUrl, readLogoDataUrl } from "@/lib/og/card-assets";

export const alt = "Birlikte izleme odası daveti";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function RoomOpengraphImage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = normalizeCode(rawCode);
  const room = code ? await findRoom(code) : null;
  if (!room) return new Response("Not found", { status: 404 });

  const rows = await db
    .select({
      displayTitle: schema.anime.displayTitle,
      coverUrl: schema.anime.coverUrl,
      bannerUrl: schema.anime.bannerUrl,
    })
    .from(schema.anime)
    .where(eq(schema.anime.id, room.animeId))
    .limit(1)
    .catch(() => []);
  const anime = rows[0];
  if (!anime) return new Response("Not found", { status: 404 });

  const [backdrop, cover, logo] = await Promise.all([
    fetchImageDataUrl(anime.bannerUrl ?? anime.coverUrl),
    fetchImageDataUrl(anime.coverUrl),
    readLogoDataUrl(),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background: "#09090d",
          fontFamily: "sans-serif",
        }}
      >
        {backdrop ? (
          <img
            src={backdrop}
            alt=""
            width={1200}
            height={630}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.38 }}
          />
        ) : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "linear-gradient(90deg, rgba(9,9,13,0.96) 0%, rgba(9,9,13,0.76) 52%, rgba(9,9,13,0.28) 100%), radial-gradient(600px 420px at 90% 10%, rgba(236,72,153,0.28), transparent 65%)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            gap: 52,
            width: "100%",
            height: "100%",
            padding: "56px 64px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              {logo ? (
                <img src={logo} alt="" width={42} height={42} style={{ borderRadius: 12, background: "#fff" }} />
              ) : null}
              <span style={{ display: "flex", fontSize: 24, fontWeight: 800, color: "#fff" }}>
                Serial<span style={{ color: "#f472b6" }}>Anime</span>
              </span>
              <span
                style={{
                  display: "flex",
                  marginLeft: 6,
                  padding: "7px 14px",
                  borderRadius: 999,
                  background: "rgba(244,114,182,0.18)",
                  border: "1px solid rgba(244,114,182,0.45)",
                  color: "#f9a8d4",
                  fontSize: 18,
                  fontWeight: 700,
                }}
              >
                ● BİRLİKTE İZLE
              </span>
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 30,
                fontSize: 62,
                lineHeight: 1.08,
                fontWeight: 800,
                letterSpacing: "-0.035em",
                color: "#ffffff",
                maxWidth: 710,
              }}
            >
              {anime.displayTitle}
            </div>
            <div style={{ display: "flex", marginTop: 14, fontSize: 28, color: "rgba(255,255,255,0.72)" }}>
              {room.episodeNumber}. Bölüm · Oda daveti
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 36 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 24px",
                  borderRadius: 18,
                  background: "rgba(255,255,255,0.09)",
                  border: "1px solid rgba(255,255,255,0.16)",
                }}
              >
                <span style={{ display: "flex", fontSize: 18, color: "rgba(255,255,255,0.5)", letterSpacing: "0.12em" }}>
                  ODA KODU
                </span>
                <span
                  style={{
                    display: "flex",
                    fontFamily: "monospace",
                    fontSize: 38,
                    fontWeight: 800,
                    color: "#ffffff",
                    letterSpacing: "0.18em",
                  }}
                >
                  {room.code}
                </span>
              </div>
              <span style={{ display: "flex", fontSize: 22, color: "#f472b6", fontWeight: 700 }}>
                Katılmak için bağlantıya gir
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              width: 300,
              height: 428,
              borderRadius: 26,
              overflow: "hidden",
              flexShrink: 0,
              background: "#17131f",
              border: "1px solid rgba(255,255,255,0.18)",
              boxShadow: "0 30px 70px rgba(0,0,0,0.55)",
            }}
          >
            {cover ? (
              <img src={cover} alt="" width={300} height={428} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : null}
          </div>
        </div>
      </div>
    ),
    size,
  );
}