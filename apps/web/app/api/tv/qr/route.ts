import QRCode from "qrcode";
import { SITE_URL } from "@/lib/core/site";

export const dynamic = "force-dynamic";

/**
 * TV ekranındaki QR kod.
 *
 * `?path=/anime/...` yalnızca site içi göreli bir yola izin verir; dış adresler indirme
 * sayfasına düşer. Böylece QR, TV'de odaklanan içeriği telefonda açar (harici yönlendirme
 * yapılamaz). TV uygulaması bu ucu eşleştirme QR'ı olarak da kullanır.
 * Kod 320px SVG olarak üretilir: ekran büyük, tarama mesafesi uzun.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("path") ?? "/uygulama-indir";
  const path = raw.startsWith("/") && !raw.startsWith("//") ? raw.slice(0, 300) : "/uygulama-indir";

  const target = new URL(path, SITE_URL).toString();
  const svg = await QRCode.toString(target, {
    type: "svg",
    margin: 1,
    width: 320,
    errorCorrectionLevel: "M",
    color: { dark: "#0f172a", light: "#ffffff" },
  }).catch(() => null);

  if (!svg) return new Response("QR üretilemedi", { status: 500 });

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
