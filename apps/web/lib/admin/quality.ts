import "server-only";

import { db, desc, schema } from "@serialanime/db";

export type QualityIssueKey = "cover" | "synopsis" | "translation" | "banner" | "genres";

export const QUALITY_ISSUE_LABELS: Record<QualityIssueKey, string> = {
  cover: "Kapak eksik",
  synopsis: "Özet eksik",
  translation: "Türkçe özet eksik",
  banner: "Afiş görseli eksik",
  genres: "Tür etiketi eksik",
};

export interface QualityIssueItem {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  issues: QualityIssueKey[];
}

export interface CatalogQualityOverview {
  total: number;
  counts: Record<QualityIssueKey, number>;
  items: QualityIssueItem[];
}

const ISSUE_KEYS: QualityIssueKey[] = ["cover", "synopsis", "translation", "banner", "genres"];

/**
 * Katalog veri kalitesi: hangi kayıtta hangi alan eksik? Panelden tek bakışta görülür,
 * böylece kapak/özet/banner tamamlama işi sıraya girebilir. Sorgu düşerse boş özet döner.
 */
export async function getCatalogQuality(limit = 60): Promise<CatalogQualityOverview> {
  const emptyCounts = Object.fromEntries(ISSUE_KEYS.map((key) => [key, 0])) as Record<QualityIssueKey, number>;

  try {
    const rows = await db
      .select({
        id: schema.anime.id,
        slug: schema.anime.slug,
        title: schema.anime.displayTitle,
        coverUrl: schema.anime.coverUrl,
        synopsis: schema.anime.synopsis,
        synopsisTr: schema.anime.synopsisTr,
        bannerUrl: schema.anime.bannerUrl,
        genres: schema.anime.genres,
      })
      .from(schema.anime)
      .orderBy(desc(schema.anime.popularity))
      .limit(1000);

    const counts = { ...emptyCounts };
    const items: QualityIssueItem[] = [];

    for (const row of rows) {
      const issues: QualityIssueKey[] = [];
      if (!row.coverUrl) issues.push("cover");
      if (!row.synopsis && !row.synopsisTr) issues.push("synopsis");
      else if (!row.synopsisTr) issues.push("translation");
      if (!row.bannerUrl) issues.push("banner");
      if (!row.genres || row.genres.length === 0) issues.push("genres");

      for (const issue of issues) counts[issue] += 1;
      if (issues.length > 0) {
        items.push({ id: row.id, slug: row.slug, title: row.title, coverUrl: row.coverUrl, issues });
      }
    }

    return { total: rows.length, counts, items: items.slice(0, limit) };
  } catch {
    return { total: 0, counts: emptyCounts, items: [] };
  }
}
