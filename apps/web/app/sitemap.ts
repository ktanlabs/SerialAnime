import type { MetadataRoute } from "next";
import { listForSitemap } from "@/lib/catalog/catalog";
import { listPublishedPosts } from "@/lib/content/blog";
import { SITE_URL } from "@/lib/core/site";

export const revalidate = 3600;

/** Yalnızca 18+ olmayan animeler siteye haritasına girer (bkz. `listForSitemap`). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/anime`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/takvim`, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/liderlik`, changeFrequency: "daily", priority: 0.5 },
    { url: `${SITE_URL}/surum-notlari`, changeFrequency: "weekly", priority: 0.4 },
    { url: `${SITE_URL}/uygulama-indir`, changeFrequency: "monthly", priority: 0.5 },
    ...["gizlilik", "sartlar", "topluluk-kurallari", "cerezler", "dmca"].map((slug) => ({ url: `${SITE_URL}/${slug}`, changeFrequency: "yearly" as const, priority: 0.3 })),
  ];

  const blogPosts = await listPublishedPosts(200).catch(() => []);
  const blogRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.5 },
    ...blogPosts.map((post) => ({ url: `${SITE_URL}/blog/${post.slug}`, lastModified: post.publishedAt, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];

  try {
    const rows = await listForSitemap();
    return [
      ...staticRoutes,
      ...blogRoutes,
      ...rows.map((row) => ({
        url: `${SITE_URL}/anime/${row.slug}`,
        lastModified: row.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
    ];
  } catch {
    // Veritabanına ulaşılamazsa (ör. derleme sırasında) yalnızca sabit sayfalar döner.
    return [...staticRoutes, ...blogRoutes];
  }
}
