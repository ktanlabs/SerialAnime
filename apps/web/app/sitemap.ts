import type { MetadataRoute } from "next";
import { listForSitemap } from "@/lib/catalog/catalog";
import { SITE_URL } from "@/lib/core/site";

export const revalidate = 3600;

/** Yalnızca 18+ olmayan animeler siteye haritasına girer (bkz. `listForSitemap`). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/takvim`, changeFrequency: "daily", priority: 0.7 },
  ];

  try {
    const rows = await listForSitemap();
    return [
      ...staticRoutes,
      ...rows.map((row) => ({
        url: `${SITE_URL}/anime/${row.slug}`,
        lastModified: row.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
    ];
  } catch {
    // Veritabanına ulaşılamazsa (ör. derleme sırasında) yalnızca sabit sayfalar döner.
    return staticRoutes;
  }
}
