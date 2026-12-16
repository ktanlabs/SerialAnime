import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Caveat, Geist, Manrope } from "next/font/google";
import { AppShell } from "@/components/shell/AppShell";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import {
  IS_PRODUCTION_DEPLOY,
  SITE_CLOSED,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/core/site";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { themeExtrasScript } from "@/lib/core/theme";
import { ToastProvider } from "@/components/ui/toast";
import { PressSprings } from "@/components/motion/PressSprings";
import "./globals.css";

// Türkçe karakterler (ğ ş ı İ ç ö ü) için latin-ext alt kümesi şart.
// Tek aile: başlık ve gövde aynı neo-grotesk yazı tipini paylaşır; hiyerarşi
// boyut, ağırlık ve boşlukla kurulur.
const sans = Geist({
  subsets: ["latin", "latin-ext"],
  variable: "--font-geist",
  display: "swap",
});

// İkincil aile (Unbound'ın `font-secondary` ölçeği): vitrin başlıklarında kullanılır.
const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  variable: "--font-manrope",
  display: "swap",
});

// Market isim fontları: yalnızca kullanıcı ilgili öğeyi kuşandığında devreye girer.
const bebas = Bebas_Neue({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  variable: "--font-bebas",
  display: "swap",
});
const caveat = Caveat({
  subsets: ["latin", "latin-ext"],
  variable: "--font-caveat",
  display: "swap",
});

const DEFAULT_TITLE = SITE_CLOSED ? `${SITE_NAME} kapandı` : `${SITE_NAME} — anime günlüğün ve topluluğun`;
const DEFAULT_DESCRIPTION = SITE_CLOSED
  ? "SerialAnime iptal edildi. Proje durduruldu; sitenin hiçbir bölümü açılmıyor."
  : SITE_DESCRIPTION;

/**
 * Kapanış sayfası, önceden kurulmuş service worker'ın önbelleğinden açılmasın:
 * kayıtlar bırakılır, tarayıcı bir sonraki isteği ağdan alır.
 */
const DROP_SERVICE_WORKER = `if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then(function (list) {
    list.forEach(function (registration) { registration.unregister(); });
  }).catch(function () {});
}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: `%s · ${SITE_NAME}` },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "tr_TR",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  // Yalnızca production indekslenir; preview, yerel ortam ve kapanış sayfası `noindex`.
  robots:
    IS_PRODUCTION_DEPLOY && !SITE_CLOSED
      ? { index: true, follow: true }
      : { index: false, follow: false },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  // Sekme simgesi, iOS ana ekran simgesi ve kısayol simgesi: güncel marka amblemi.
  // Dosya adları sürümlü: tarayıcı eski favicon önbelleğini kullanmaz.
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "any" },
      { url: "/brand/favicon.png?v=2", type: "image/png", sizes: "any" },
    ],
    shortcut: ["/icon.png", "/brand/favicon.png?v=2"],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "any" }],
  },
  authors: [{ name: "Ktan Labs" }],
  creator: "Ktan Labs",
  publisher: "Ktan Labs",
  other: { "application-name": SITE_NAME },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // NOT: maximumScale / userScalable KASITLI olarak yok — pinch-zoom erişilebilirlik için açık kalır.
  viewportFit: "cover",
  // Mobil klavye açıldığında görünür alan küçülsün: sohbet kabuğu (100dvh) klavyeyle
  // birlikte daralır, yazma alanı ekranın altında kalmaz.
  interactiveWidget: "resizes-content",
  themeColor: SITE_CLOSED
    ? "#9e2d19"
    : [
        { media: "(prefers-color-scheme: light)", color: "#fbfbfb" },
        { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
      ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  /*
   * Kapanış modu: uygulama kabuğu hiç kurulmaz. Üst/alt çubuk, arama katmanı, bildirim
   * yoklaması ve tüm kapılar (onboarding, doğrulama) devre dışı; ziyaretçi yalnızca
   * kapanış duyurusunu görür. Tema/sağlayıcı da gerekmez: sayfa kendi rengini taşır.
   */
  if (SITE_CLOSED) {
    return (
      <html lang="tr" className="bg-[#9e2d19]" suppressHydrationWarning>
        <body className={`${sans.variable} ${bebas.variable} font-sans antialiased`}>
          {children}
          <script dangerouslySetInnerHTML={{ __html: DROP_SERVICE_WORKER }} />
        </body>
      </html>
    );
  }

  return (
    <html lang="tr" suppressHydrationWarning>
      <body
        className={`${sans.variable} ${manrope.variable} ${bebas.variable} ${caveat.variable} font-sans antialiased`}
      >
        {/* Vurgu rengi ve OLED seçimi: ilk boyamadan önce, tema betiğinden hemen sonra. */}
        <script dangerouslySetInnerHTML={{ __html: themeExtrasScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: SITE_NAME,
                  url: SITE_URL,
                  logo: `${SITE_URL}/brand/favicon.png`,
                },
                {
                  "@type": "WebSite",
                  name: SITE_NAME,
                  url: SITE_URL,
                  description: SITE_DESCRIPTION,
                  inLanguage: "tr-TR",
                  potentialAction: {
                    "@type": "SearchAction",
                    target: `${SITE_URL}/ara?q={search_term_string}`,
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }).replace(/</g, "\\u003c"),
          }}
        />
        <ThemeProvider>
          <ToastProvider>
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </ThemeProvider>
        <PressSprings />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
