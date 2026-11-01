import type { MetadataRoute } from "next";
import { IS_PRODUCTION_DEPLOY, SITE_URL } from "@/lib/core/site";

export default function robots(): MetadataRoute.Robots {
  // Preview ve yerel ortamlar hiçbir şekilde taranmaz.
  if (!IS_PRODUCTION_DEPLOY) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/giris", "/kayit", "/sifremi-unuttum", "/sifre-sifirla", "/ayarlar", "/bildirimler", "/mesajlar"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
