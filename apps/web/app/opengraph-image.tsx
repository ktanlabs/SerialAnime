import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { SITE_NAME } from "@/lib/core/site";

export const alt = `${SITE_NAME} — anime izle, kaydet, paylaş`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Paylaşım kartı (Open Graph / Twitter).
 *
 * Tek marka kaynağı kullanılır: `public/brand/logo.png`. Kart koyu zeminde,
 * solda kelime markası ve tek satır anlatım, sağda yeni amblem durur.
 * Yazı tipi için ek dosya indirilmez; `next/og` varsayılanı Türkçe karakterleri kapsar.
 */
export default async function OpengraphImage() {
  const logo = await readFile(path.join(process.cwd(), "public/brand/logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#0a0a0d",
          position: "relative",
          overflow: "hidden",
          fontFamily: "sans-serif",
        }}
      >
        {/* Zemin ışığı: markanın pembe-mor tonu, sol üstten yumuşak geçiş. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "radial-gradient(900px 620px at 8% -10%, rgba(236,72,153,0.32), transparent 62%), radial-gradient(700px 520px at 100% 110%, rgba(99,102,241,0.24), transparent 65%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage: "radial-gradient(1000px 560px at 45% 40%, black, transparent 78%)",
          }}
        />

        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            padding: "72px 80px",
            gap: 56,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 700 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                alignSelf: "flex-start",
                padding: "10px 18px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,0.16)",
                background: "rgba(255,255,255,0.06)",
                color: "#f9a8d4",
                fontSize: 20,
                letterSpacing: "0.16em",
                fontWeight: 700,
              }}
            >
              <div style={{ display: "flex", width: 8, height: 8, borderRadius: 999, background: "#f472b6" }} />
              ANIME PLATFORMU
            </div>

            <div style={{ display: "flex", marginTop: 34, fontSize: 104, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
              <span style={{ color: "#ffffff" }}>Serial</span>
              <span style={{ color: "#f472b6" }}>Anime</span>
            </div>

            <div
              style={{
                display: "flex",
                marginTop: 26,
                fontSize: 32,
                lineHeight: 1.4,
                color: "rgba(255,255,255,0.72)",
                letterSpacing: "-0.01em",
              }}
            >
              Anime günlüğün, topluluk ve kendine ait bir profil. İzle, kaydet, paylaş.
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 44 }}>
              <div style={{ display: "flex", width: 56, height: 5, borderRadius: 999, background: "#f472b6" }} />
              <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.6)", letterSpacing: "0.02em" }}>
                Takvim · Topluluk · XP Market
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 336,
              height: 336,
              borderRadius: 68,
              background: "linear-gradient(160deg, #ffffff 0%, #f6e9f4 100%)",
              boxShadow: "0 40px 90px rgba(236,72,153,0.35)",
              flexShrink: 0,
            }}
          >
            <img src={logoSrc} alt="" width={268} height={268} style={{ objectFit: "contain" }} />
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            right: 80,
            bottom: 46,
            display: "flex",
            fontSize: 20,
            letterSpacing: "0.28em",
            color: "rgba(255,255,255,0.4)",
          }}
        >
          SERIALANIME
        </div>
      </div>
    ),
    size,
  );
}
