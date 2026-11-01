import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import type { NextConfig } from "next";

// Tek `.env` kuralı: ortam değişkenleri deponun KÖK `.env` dosyasında tutulur (db araçlarıyla ortak).
// Next yalnızca apps/web içindeki .env dosyalarını okuduğu için kökü burada yüklüyoruz. Zaten tanımlı
// (Codespaces/Vercel sırrı) ya da boş değerler ezilmez/aktarılmaz. Vercel'de dosya yoktur, atlanır.
const rootEnvPath = resolve(process.cwd(), "../../.env");
if (existsSync(rootEnvPath)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(rootEnvPath, "utf8")))) {
    if (value !== "" && process.env[key] === undefined) process.env[key] = value;
  }
}

const buildId = process.env.VERCEL_GIT_COMMIT_SHA ?? "dev";
// Derleme zamanı: istemci, duyurulan derlemenin kendisinden YENİ olup olmadığını buna bakarak anlar
// (bkz. packages/shared/src/release.ts `shouldPromptUpdate`). `BUILD_TIME` ile dışarıdan sabitlenebilir.
const buildTime = process.env.BUILD_TIME ?? new Date().toISOString();

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // CSP (nonce tabanlı) Faz 8'de eklenecek — bkz. docs/faz0-plan.md
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@serialanime/shared", "@serialanime/db"],
  // Codespaces önizleme adresinden (…app.github.dev) açılan geliştirme sunucusuna izin ver.
  allowedDevOrigins: ["*.app.github.dev"],
  // İstemci, kendi derleme kimliğini/zamanını `/api/version` cevabıyla karşılaştırır.
  env: { NEXT_PUBLIC_BUILD_ID: buildId, NEXT_PUBLIC_BUILD_TIME: buildTime },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Service worker asla önbelleğe alınmamalı; aksi halde güncelleme yayılmaz.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/api/version",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
    ];
  },
};

export default nextConfig;
