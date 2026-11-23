import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Caveat, Geist } from "next/font/google";
import { AppShell } from "@/components/shell/AppShell";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { IS_PRODUCTION_DEPLOY, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/core/site";
import { APPEARANCE_INIT_SCRIPT } from "@/lib/core/appearance";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ToastProvider } from "@/components/ui/toast";
import { RouteProgress } from "@/components/shell/RouteProgress";
import "./globals.css";

// Türkçe karakterler (ğ ş ı İ ç ö ü) için latin-ext alt kümesi şart.
// Tek aile: başlık ve gövde aynı neo-grotesk yazı tipini paylaşır; hiyerarşi
// boyut, ağırlık ve boşlukla kurulur.
const sans = Geist({
  subsets: ["latin", "latin-ext"],
  variable: "--font-geist",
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
  // Sekme simgesi, iOS ana ekran simgesi ve kısayol simgesi: tek marka dosyası.
  icons: {
    icon: [{ url: "/brand/logo.png", type: "image/png" }],
    shortcut: ["/brand/logo.png"],
    apple: [{ url: "/brand/logo.png", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // NOT: maximumScale / userScalable KASITLI olarak yok — pinch-zoom erişilebilirlik için açık kalır.
  viewportFit: "cover",
  // Mobil klavye açıldığında görünür alan küçülsün: sohbet kabuğu (100dvh) klavyeyle
  // birlikte daralır, yazma alanı ekranın altında kalmaz.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        {/* Tema özniteliğini next-themes ilk boyamadan önce yazar; görünüm tercihleri de aynı anda uygulanır. */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT_SCRIPT }} />
      </head>
      <body
        className={`${sans.variable} ${bebas.variable} ${caveat.variable} font-sans antialiased`}
      >
        <ThemeProvider>
          <ToastProvider>
            <RouteProgress />
            <AppShell>{children}</AppShell>
          </ToastProvider>
        </ThemeProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
