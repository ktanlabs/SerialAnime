import type { NextConfig } from "next";

// Ortam değişkenleri YALNIZCA ortamdan (Vercel → Settings → Environment Variables) okunur; yerel .env yüklenmez.

const buildId = process.env.WORKERS_CI_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "dev";
// Derleme zamanı: istemci, duyurulan derlemenin kendisinden YENİ olup olmadığını buna bakarak anlar
// (bkz. packages/shared/src/release.ts `shouldPromptUpdate`). `BUILD_TIME` ile dışarıdan sabitlenebilir.
const buildTime = process.env.BUILD_TIME ?? new Date().toISOString();

function originOf(value: string | undefined): string | null {
  try {
    return value ? new URL(value).origin : null;
  } catch {
    return null;
  }
}

const realtimeOrigin = originOf(process.env.REALTIME_BASE_URL);
const productionOnly = process.env.NODE_ENV === "production";

/**
 * İçerik Güvenliği Politikası. Nonce'suz (`'unsafe-inline'`) başlangıç sürümü: harici betik kaynaklarını, eklentileri,
 * `<base>` değiştirmeyi, çerçeveye gömülmeyi ve izinsiz form hedeflerini engeller. Varsayılan RAPOR-ONLY'dir
 * (engellemez; ihlaller `/api/csp-report` ile Vercel log'una `[csp]` satırı olarak düşer). Log temizse Vercel'de
 * `CSP_ENFORCE=true` tanımlayıp yeniden dağıt. Nonce'lu sıkı sürüm sonraki adımdır.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  // https: gerekli: hls.js liste/parçaları XHR ile CDN'den çeker (kaynak sunucu CORS'a izin vermeli).
  `connect-src 'self' https:${realtimeOrigin ? ` ${realtimeOrigin}` : ""}`,
  // Video artık gömülü çerçeve değil: kendi oynatıcımız aynı kaynaktan akar. Çerçeve yalnızca fragman için.
  "frame-src https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
  "report-uri /api/csp-report",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Geliştirme sunucusu (HMR/eval) CSP ve önizleme iframe'i (X-Frame-Options) ile bozulmasın diye yalnızca production'da.
  ...(productionOnly
    ? [
        { key: "X-Frame-Options", value: "DENY" },
        {
          key: process.env.CSP_ENFORCE === "true" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
          value: contentSecurityPolicy,
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  transpilePackages: ["@serialanime/shared", "@serialanime/db"],
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  // Codespaces ve bulut önizleme adreslerinden açılan geliştirme sunucusuna izin ver.
  // Bulut önizleme adresi oturum başına değiştiği için `PREVIEW_HOST` ile dışarıdan verilebilir.
  allowedDevOrigins: ["*.app.github.dev", "*.freebuff.site", "*.run.app", ...(process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : [])],
  // İstemci, kendi derleme kimliğini/zamanını `/api/version` cevabıyla karşılaştırır.
  env: { NEXT_PUBLIC_BUILD_ID: buildId, NEXT_PUBLIC_BUILD_TIME: buildTime },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // İstisna YALNIZCA ayarlar: TV eşleştirme QR'ı için kamera gerekir. Global `camera=()`
        // kalan tüm sayfalarda geçerli kalır. Sonra gelen kural aynı başlığı ezdiği için sıra önemli.
        source: "/ayarlar/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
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
      {
        // Statik varlıklar (kapaklar, ikonlar, fontlar) uzun süre önbelleğe alınır.
        source: "/:path*\\.(png|jpg|jpeg|webp|avif|svg|ico|woff2|woff)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
