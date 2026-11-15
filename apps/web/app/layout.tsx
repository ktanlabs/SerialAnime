import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Caveat, Figtree, Fraunces } from "next/font/google";
import { AppShell } from "@/components/shell/AppShell";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { IS_PRODUCTION_DEPLOY, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/core/site";
import { APPEARANCE_INIT_SCRIPT } from "@/lib/core/appearance";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { RouteProgress } from "@/components/shell/RouteProgress";
import "./globals.css";

// Türkçe karakterler (ğ ş ı İ ç ö ü) için latin-ext alt kümesi şart.
// Başlıklar serif: sıcak kâğıt zeminle birlikte siteye editoryal bir duruş verir,
// geometrik sans başlıkların "şablon" hissini kırar.
const display = Fraunces({
  subsets: ["latin", "latin-ext"],
  variable: "--font-fraunces",
  display: "swap",
});

const sans = Figtree({
  subsets: ["latin", "latin-ext"],
  variable: "--font-figtree",
  display: "swap",
});

// Market isim fontları: yalnızca kullanıcı ilgili öğeyi kuşandığında devreye girer.
const bebas = Bebas_Neue({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-bebas", display: "swap" });
const caveat = Caveat({ subsets: ["latin", "latin-ext"], variable: "--font-caveat", display: "swap" });

const DEFAULT_TITLE = `${SITE_NAME} — anime günlüğün ve topluluğun`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "tr_TR",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: SITE_DESCRIPTION,
  },
  // Yalnızca production indekslenir; preview ve yerel ortam `noindex`.
  robots: IS_PRODUCTION_DEPLOY ? { index: true, follow: true } : { index: false, follow: false },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // NOT: maximumScale / userScalable KASITLI olarak yok — pinch-zoom erişilebilirlik için açık kalır.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5f1" },
    { media: "(prefers-color-scheme: dark)", color: "#22201d" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        {/* Tema özniteliğini next-themes ilk boyamadan önce yazar; görünüm tercihleri de aynı anda uygulanır. */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT_SCRIPT }} />
      </head>
      <body className={`${display.variable} ${sans.variable} ${bebas.variable} ${caveat.variable} font-sans antialiased`}>
        <ThemeProvider>
          <RouteProgress />
          <AppShell>{children}</AppShell>
        </ThemeProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
